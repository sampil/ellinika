import { clear } from 'idb-keyval';
import { appendEvent, getCursor, getEvents, getPending, markSynced, mergeEvents, setCursor, type ReviewEvent } from '../../src/progress/store';

const ev = (over: Partial<ReviewEvent>): ReviewEvent => ({
  id: crypto.randomUUID(), profileId: 'semyon', itemId: 'w-thalassa', exercise: 'intro',
  result: 'intro', at: '2026-12-08T10:00:00.000Z', deviceId: 'd1', ...over,
});

beforeEach(async () => { await clear(); });

test('profiles do not share events', async () => {
  await appendEvent(ev({ profileId: 'semyon' }));
  expect(await getEvents('katherine')).toEqual([]);
  expect(await getEvents('semyon')).toHaveLength(1);
});

test('concurrent appends are all kept', async () => {
  await Promise.all([
    appendEvent(ev({ at: '2026-12-08T10:00:03.000Z' })),
    appendEvent(ev({ at: '2026-12-08T10:00:01.000Z' })),
    appendEvent(ev({ at: '2026-12-08T10:00:02.000Z' })),
  ]);
  const events = await getEvents('semyon');
  expect(events.map((e) => e.at)).toEqual([
    '2026-12-08T10:00:01.000Z', '2026-12-08T10:00:02.000Z', '2026-12-08T10:00:03.000Z',
  ]);
});

test('empty profile has no events', async () => {
  expect(await getEvents('katherine')).toEqual([]);
});

describe('sync bookkeeping', () => {
  it('everything local is pending until marked synced', async () => {
    const a = ev({ id: 'a' }); const b = ev({ id: 'b', at: '2026-12-08T10:00:01.000Z' });
    await appendEvent(a); await appendEvent(b);
    expect((await getPending('semyon')).map((e) => e.id)).toEqual(['a', 'b']);
    await markSynced('semyon', ['a']);
    expect((await getPending('semyon')).map((e) => e.id)).toEqual(['b']);
    expect(await getPending('katherine')).toEqual([]);
  });

  it('mergeEvents adds only unknown ids, keeps them synced, and returns the count', async () => {
    await appendEvent(ev({ id: 'a' }));
    const added = await mergeEvents('semyon', [ev({ id: 'a' }), ev({ id: 'c', at: '2026-12-08T09:00:00.000Z' })]);
    expect(added).toBe(1);
    expect((await getEvents('semyon')).map((e) => e.id)).toEqual(['c', 'a']);
    expect((await getPending('semyon')).map((e) => e.id)).toEqual(['a']);
  });

  it('cursor is stored per profile', async () => {
    expect(await getCursor('semyon')).toBeNull();
    await setCursor('semyon', '2026-12-08T10:00:00.000Z');
    expect(await getCursor('semyon')).toBe('2026-12-08T10:00:00.000Z');
    expect(await getCursor('katherine')).toBeNull();
  });
});
