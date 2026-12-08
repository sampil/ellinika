import { buildSession, buildExtraSession } from '../../src/session/session';
import { computeStates } from '../../src/srs/srs';
import { event, seeded, word } from '../fixtures';
import type { Item } from '../../src/content/types';

const many = (n: number): Item[] =>
  Array.from({ length: n }, (_, i) => word(`w-x${i}`, `λέξη${'α'.repeat(i + 1)}`, `слово${i}`));
const now = new Date('2026-12-08T12:00:00');

const lessonItems = (lessons: string[], per: number): Item[] =>
  lessons.flatMap((l, li) => Array.from({ length: per }, (_, i) =>
    word(`w-${l}-${i}`, `λέξη${'α'.repeat(li * per + i + 1)}`, `слово ${l} ${i}`, { lesson: l })));

test('new items start with a knowledge check instead of a card, once each', () => {
  const items = many(30);
  const s = buildSession({ items, states: new Map(), events: [], now, hasVoice: true, rng: seeded(2) });
  expect(s).toHaveLength(12);
  expect(s.every((e) => e.kind !== 'intro' && 'check' in e && e.check)).toBe(true);
  const ids = s.map((e) => ('item' in e ? e.item.id : ''));
  expect(new Set(ids).size).toBe(12);
  expect([...ids].sort()).toEqual(items.slice(0, 12).map((i) => i.id).sort());
});

test('a failed check brings the card and a later exercise for the same item', () => {
  const s = buildSession({ items: many(3), states: new Map(), events: [], now, hasVoice: true, rng: seeded(2) });
  for (const e of s) {
    if (!('check' in e) || !e.check) throw new Error('no check');
    const [card, follow] = e.check.onFail;
    expect(card.kind).toBe('intro');
    expect(follow.kind).not.toBe('intro');
    expect('item' in card && card.item.id).toBe('item' in e && e.item.id);
    expect('item' in follow && follow.item.id).toBe('item' in e && e.item.id);
  }
});

test('the first half of the notebook counts as known when answered right', () => {
  const items = lessonItems(['L01', 'L02', 'L03', 'L04'], 2);
  const s = buildSession({ items, states: new Map(), events: [], now, hasVoice: true, rng: seeded(5) });
  const easy = new Map(s.map((e) => ['item' in e ? e.item.lesson : '', 'check' in e && e.check?.easy]));
  expect(Object.fromEntries(easy)).toEqual({ L01: true, L02: true, L03: false, L04: false });
});

test('no new items once the daily budget was used', () => {
  const items = many(20);
  const events = items.slice(0, 8).map((it, i) => event(it.id, i % 2 ? 'intro' : 'known', `2026-12-08T09:0${i}:00`));
  const states = computeStates(events);
  const s = buildSession({ items, states, events, now, hasVoice: true, rng: seeded(2), newPerDay: 8 });
  expect(s.filter((e) => 'check' in e && e.check)).toHaveLength(0);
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
