import { clear } from 'idb-keyval';
import { appendEvent, getEvents, type ReviewEvent } from '../../src/progress/store';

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
