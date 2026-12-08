import { buildSession, buildExtraSession } from '../../src/session/session';
import { computeStates } from '../../src/srs/srs';
import { event, seeded, word } from '../fixtures';
import type { Item } from '../../src/content/types';

const many = (n: number): Item[] =>
  Array.from({ length: n }, (_, i) => word(`w-x${i}`, `λέξη${'α'.repeat(i + 1)}`, `слово${i}`));
const now = new Date('2026-12-08T12:00:00');

test('new items: 8 intros, each followed later by a second exercise', () => {
  const items = many(20);
  const s = buildSession({ items, states: new Map(), events: [], now, hasVoice: true, rng: seeded(2) });
  const intros = s.filter((e) => e.kind === 'intro');
  expect(intros).toHaveLength(8);
  for (const intro of intros) {
    if (intro.kind !== 'intro') continue;
    const first = s.indexOf(intro);
    const later = s.findIndex((e, i) => i > first && e.kind !== 'intro' && 'item' in e && e.item.id === intro.item.id);
    expect(later).toBeGreaterThan(first);
  }
});

test('no new items once 8 were introduced today', () => {
  const items = many(20);
  const events = items.slice(0, 8).map((it, i) => event(it.id, 'intro', `2026-12-08T09:0${i}:00`));
  const states = computeStates(events);
  const s = buildSession({ items, states, events, now, hasVoice: true, rng: seeded(2) });
  expect(s.filter((e) => e.kind === 'intro')).toHaveLength(0);
});

test('retired items never appear', () => {
  const items = [word('w-r', 'παλιό', 'старое', { retired: true }), ...many(3)];
  const s = buildSession({ items, states: new Map(), events: [], now, hasVoice: true, rng: seeded(2) });
  expect(s.some((e) => 'item' in e && e.item.id === 'w-r')).toBe(false);
});

test('nothing due and nothing new gives an empty session', () => {
  const items = many(2);
  const events = items.map((it) => event(it.id, 'intro', '2026-12-08T11:00:00'));
  const later = items.map((it) => event(it.id, 'correct', '2026-12-08T11:30:00'));
  const states = computeStates([...events, ...later]);
  const s = buildSession({ items, states, events: [...events, ...later], now: new Date('2026-12-08T11:31:00'), hasVoice: true, rng: seeded(2), newPerDay: 2 });
  expect(s).toEqual([]);
});

test('extra session uses only seen items and never intros', () => {
  const items = many(20);
  const events = items.slice(0, 5).map((it) => event(it.id, 'intro', '2026-12-08T09:00:00'));
  const s = buildExtraSession({ items, states: computeStates(events), hasVoice: true, rng: seeded(4) });
  expect(s.length).toBeGreaterThan(0);
  expect(s.length).toBeLessThanOrEqual(12);
  expect(s.every((e) => e.kind !== 'intro')).toBe(true);
});
