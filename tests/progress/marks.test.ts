import { clear } from 'idb-keyval';
import { focusSet, markItem } from '../../src/progress/marks';
import { getEvents } from '../../src/progress/store';
import { buildSession } from '../../src/session/session';
import { computeStates } from '../../src/srs/srs';
import { event, seeded, word } from '../fixtures';

beforeEach(async () => { await clear(); });

test('«знаю» makes an item learned, «не знаю» sends it back to learning', async () => {
  await markItem('semyon', 'w-a', 'know');
  let s = computeStates(await getEvents('semyon')).get('w-a')!;
  expect(s.level).toBe(3);
  await markItem('semyon', 'w-a', 'dont-know');
  s = computeStates(await getEvents('semyon')).get('w-a')!;
  expect(s.level).toBe(1);
  expect((await getEvents('semyon')).every((e) => e.exercise === 'manual')).toBe(true);
});

test('«подтянуть» is a switch and does not change the learning state', async () => {
  await markItem('katherine', 'w-a', 'focus');
  await markItem('katherine', 'w-b', 'focus');
  await markItem('katherine', 'w-a', 'unfocus');
  const events = await getEvents('katherine');
  expect([...focusSet(events)]).toEqual(['w-b']);
  expect(computeStates(events).size).toBe(0);
  expect(await getEvents('semyon')).toEqual([]);
});

test('focused items come first in a session, even strong ones', () => {
  const now = new Date('2026-12-08T12:00:00');
  const items = Array.from({ length: 30 }, (_, i) => word(`w-${i}`, `λέξη${'α'.repeat(i + 1)}`, `слово ${i}`));
  const ago = (d: number) => new Date(now.getTime() - d * 864e5).toISOString();
  const events = [
    ...items.slice(0, 20).map((it, i) => event(it.id, 'known', ago(i < 19 ? 5 : 0.5))),
    { ...event('w-19', 'focus', ago(0.01)), exercise: 'manual' as const },
    { ...event('w-25', 'focus', ago(0.01)), exercise: 'manual' as const },
  ];
  const s = buildSession({ items, states: computeStates(events), events, now, hasVoice: false, rng: seeded(1) });
  const ids = s.flatMap((e) => ('item' in e ? [e.item.id] : e.kind === 'pairs' ? e.items.map((w) => w.id) : []));
  expect(ids).toContain('w-19');
  expect(ids).toContain('w-25');
});

test('«подтянуть» clears itself after 3 right answers in a row', () => {
  const at = (m: number) => `2026-12-08T12:${String(m).padStart(2, '0')}:00.000Z`;
  const focus = { ...event('w-a', 'focus', at(0)), exercise: 'manual' as const };
  const ok = (m: number) => event('w-a', 'correct', at(m));
  expect([...focusSet([focus, ok(1), ok(2)])]).toEqual(['w-a']);
  expect([...focusSet([focus, ok(1), ok(2), event('w-a', 'known', at(3))])]).toEqual([]);
  // a slip resets the count
  expect([...focusSet([focus, ok(1), event('w-a', 'almost', at(2)), ok(3), ok(4)])]).toEqual(['w-a']);
  // own «знаю» is not practice; answers before the mark do not count
  const late = { ...focus, at: at(10) };
  const know = { ...event('w-a', 'known', at(11)), exercise: 'manual' as const };
  expect([...focusSet([ok(1), ok(2), ok(3), late, know, ok(12)])]).toEqual(['w-a']);
});
