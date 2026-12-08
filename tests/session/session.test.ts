import { buildSession, todayCounts } from '../../src/session/session';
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

test('no daily cap: new checks keep coming after many items met today', () => {
  const items = many(80);
  const events = items.slice(0, 50).map((it, i) => event(it.id, 'known', new Date(Date.parse('2026-12-08T08:00:00') + i * 6e4).toISOString()));
  const s = buildSession({ items, states: computeStates(events), events, now, hasVoice: true, rng: seeded(2) });
  expect(s.filter((e) => 'check' in e && e.check).length).toBeGreaterThan(0);
});

const daysAgo = (d: number) => new Date(now.getTime() - d * 864e5).toISOString();

test('with nothing due, half the session is new material and half the weakest known items', () => {
  const items = many(40);
  // 20 items known earlier: older answers are weaker now; none of them is due yet
  const events = items.slice(0, 20).map((it, i) => event(it.id, 'known', daysAgo(i < 10 ? 5 : 1)));
  const states = computeStates(events);
  const s = buildSession({ items, states, events, now, hasVoice: true, rng: seeded(3) });
  const checks = s.filter((e) => 'check' in e && e.check);
  const reviews = s.filter((e) => !('check' in e && e.check));
  expect(checks).toHaveLength(6);
  const reviewIds = reviews.flatMap((e) => ('item' in e ? [e.item.id] : e.kind === 'pairs' ? e.items.map((w) => w.id) : []));
  expect(reviewIds).toHaveLength(6);
  const weak = new Set(items.slice(0, 10).map((i) => i.id));
  expect(reviewIds.every((id) => weak.has(id))).toBe(true);
});

test('items answered in the last 20 minutes are not repeated as weak items', () => {
  const items = many(4);
  const events = [
    ...items.slice(0, 2).map((it) => event(it.id, 'known', daysAgo(5))),
    ...items.slice(2).map((it) => event(it.id, 'known', new Date(now.getTime() - 5 * 6e4).toISOString())),
  ];
  const s = buildSession({ items, states: computeStates(events), events, now, hasVoice: true, rng: seeded(3) });
  const ids = s.map((e) => ('item' in e ? e.item.id : ''));
  expect(ids.sort()).toEqual(['w-x0', 'w-x1']);
});

test('when the notebook is all met, the session is made of the weakest items', () => {
  const items = many(15);
  const events = items.map((it, i) => event(it.id, 'known', daysAgo(1 + (i % 5))));
  const s = buildSession({ items, states: computeStates(events), events, now, hasVoice: true, rng: seeded(3) });
  expect(s.length).toBeGreaterThanOrEqual(8);
  expect(s.some((e) => 'check' in e && e.check)).toBe(false);
});

test('retired items never appear', () => {
  const items = [word('w-r', 'παλιό', 'старое', { retired: true }), ...many(3)];
  const s = buildSession({ items, states: new Map(), events: [], now, hasVoice: true, rng: seeded(2) });
  expect(s.some((e) => 'item' in e && e.item.id === 'w-r')).toBe(false);
});

test('home counts: due, new left in the notebook, learned', () => {
  const items = many(10);
  const events = items.slice(0, 3).map((it) => event(it.id, 'known', daysAgo(1)));
  expect(todayCounts({ items, states: computeStates(events), events, now })).toEqual({ due: 0, fresh: 7, learned: 3 });
});

test('a session is never empty while something was met, even if all was just answered', () => {
  const items = many(3);
  const events = items.map((it) => event(it.id, 'known', new Date(now.getTime() - 6e4).toISOString()));
  const s = buildSession({ items, states: computeStates(events), events, now, hasVoice: true, rng: seeded(3) });
  expect(s.length).toBe(3);
});
