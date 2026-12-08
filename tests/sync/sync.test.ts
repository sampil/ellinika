import { clear } from 'idb-keyval';
import { appendEvent, getCursor, getEvents, getPending, type ReviewEvent } from '../../src/progress/store';
import { SyncError, type SyncApi } from '../../src/sync/api';
import { syncProfile } from '../../src/sync/sync';

const ev = (id: string, over: Partial<ReviewEvent> = {}): ReviewEvent => ({
  id, profileId: 'semyon', itemId: 'w-thalassa', exercise: 'intro', result: 'intro',
  at: `2026-12-08T10:00:0${id.length}.000Z`, deviceId: 'd1', ...over,
});

/** In-memory server: one shared log for all devices. */
function fakeServer(code = 'OK') {
  const log: ReviewEvent[] = [];
  const pushes: ReviewEvent[][] = [];
  const api: SyncApi = {
    async checkCode(c) { return c === code; },
    async push(c, events) {
      if (c !== code) throw new SyncError('bad-code');
      pushes.push(events);
      for (const e of events) if (!log.some((x) => x.id === e.id)) log.push(e);
    },
    async pull(c, p, since) {
      if (c !== code) throw new SyncError('bad-code');
      const i = since ? Number(since) : 0;
      return { events: log.slice(i).filter((e) => e.profileId === p), cursor: String(log.length) };
    },
  };
  return { api, log, pushes };
}

beforeEach(async () => { await clear(); });

test('pushes pending events, then nothing on the next sync', async () => {
  const s = fakeServer();
  await appendEvent(ev('a'));
  await syncProfile(s.api, 'OK', 'semyon');
  expect(s.log.map((e) => e.id)).toEqual(['a']);
  expect(await getPending('semyon')).toEqual([]);
  await syncProfile(s.api, 'OK', 'semyon');
  expect(s.pushes.at(-1) ?? []).toHaveLength(1);
  expect(s.pushes).toHaveLength(1);
});

test('pulls events from another device and moves the cursor', async () => {
  const s = fakeServer();
  s.log.push(ev('bb', { deviceId: 'phone' }), ev('k', { profileId: 'katherine' }));
  const r = await syncProfile(s.api, 'OK', 'semyon');
  expect(r.pulled).toBe(1);
  expect((await getEvents('semyon')).map((e) => e.id)).toEqual(['bb']);
  expect(await getEvents('katherine')).toEqual([]);
  expect(await getCursor('semyon')).toBe('2');
  expect(await getPending('semyon')).toEqual([]);
});

test('own pushed events coming back are not duplicated', async () => {
  const s = fakeServer();
  await appendEvent(ev('a'));
  const r = await syncProfile(s.api, 'OK', 'semyon');
  expect(r.pulled).toBe(0);
  expect(await getEvents('semyon')).toHaveLength(1);
});

test('a failed push keeps events pending and rethrows', async () => {
  const s = fakeServer();
  s.api.push = async () => { throw new SyncError('network'); };
  await appendEvent(ev('a'));
  await expect(syncProfile(s.api, 'OK', 'semyon')).rejects.toEqual(new SyncError('network'));
  expect((await getPending('semyon')).map((e) => e.id)).toEqual(['a']);
});

test('a wrong code is reported as bad-code', async () => {
  const s = fakeServer();
  await expect(syncProfile(s.api, 'WRONG', 'semyon')).rejects.toEqual(new SyncError('bad-code'));
});
