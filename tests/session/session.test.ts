import { buildSession, LEECH_LAPSES, newShare, SESSION_SIZE, todayCounts } from '../../src/session/session';
import { computeStates, skillOf } from '../../src/srs/srs';
import type { ExerciseKind, ReviewEvent } from '../../src/progress/store';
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
  expect(s).toHaveLength(SESSION_SIZE);
  expect(s.every((e) => e.kind !== 'intro' && 'check' in e && e.check)).toBe(true);
  const ids = s.map((e) => ('item' in e ? e.item.id : ''));
  expect(new Set(ids).size).toBe(SESSION_SIZE);
  expect([...ids].sort()).toEqual(items.slice(0, SESSION_SIZE).map((i) => i.id).sort());
});

test('a failed check brings the card and three more tries for the same item, all on recognising it', () => {
  const s = buildSession({ items: many(3), states: new Map(), events: [], now, hasVoice: true, rng: seeded(2) });
  for (const e of s) {
    if (!('check' in e) || !e.check) throw new Error('no check');
    const { card, steps } = e.check;
    expect(card.kind).toBe('intro');
    expect(steps).toHaveLength(3);
    for (const st of steps) {
      expect(st.kind).not.toBe('intro');
      expect('item' in st && st.item.id).toBe('item' in e && e.item.id);
    }
    expect('item' in card && card.item.id).toBe('item' in e && e.item.id);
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

test('with nothing due and checks going well, 3/4 of the session is new: new items and starting to recall known ones', () => {
  const items = many(40);
  // 20 items known earlier: older answers are weaker now; none of them is due yet
  const events = items.slice(0, 20).map((it, i) => event(it.id, 'known', daysAgo(i < 10 ? 5 : 1)));
  const states = computeStates(events);
  const s = buildSession({ items, states, events, now, hasVoice: true, rng: seeded(3) });
  const checks = s.filter((e) => 'check' in e && e.check);
  const startRecall = s.filter((e) => !e.check && 'item' in e && skillOf(e.kind as ExerciseKind) === 'recall');
  expect(checks).toHaveLength(8);
  expect(startRecall).toHaveLength(7);
  expect(startRecall.every((e) => 'item' in e && states.has(e.item.id) && !states.get(e.item.id)!.recall)).toBe(true);
  const ids = s.flatMap((e) => ('item' in e ? [e.item.id] : e.kind === 'pairs' ? e.items.map((w) => w.id) : []));
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids).toHaveLength(SESSION_SIZE);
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
  expect(todayCounts({ items, states: computeStates(events), events, now })).toEqual({ due: 0, fresh: 7, learned: 3, recalled: 0 });
});

test('a session is never empty while something was met, even if all was just answered', () => {
  const items = many(3);
  const events = items.map((it) => event(it.id, 'known', new Date(now.getTime() - 6e4).toISOString()));
  const s = buildSession({ items, states: computeStates(events), events, now, hasVoice: true, rng: seeded(3) });
  expect(s.length).toBe(3);
});

describe('share of new material follows how the knowledge checks go', () => {
  const checks = (results: ('known' | 'correct' | 'wrong')[]) =>
    results.map((r, i) => event(`w-c${i}`, r, new Date(now.getTime() - (results.length - i) * 6e4).toISOString()));

  it('is half until there are a few checks', () => {
    expect(newShare([], now)).toBe(0.5);
    expect(newShare(checks(['known', 'known', 'known']), now)).toBe(0.5);
  });

  it('grows to 3/4 when 80% or more of the recent checks are right', () => {
    expect(newShare(checks(['known', 'correct', 'known', 'known', 'wrong', 'known', 'known', 'correct', 'known', 'known']), now)).toBe(0.75);
  });

  it('drops to 1/4 when fewer than half are right', () => {
    expect(newShare(checks(['wrong', 'wrong', 'known', 'wrong', 'correct', 'wrong']), now)).toBe(0.25);
  });

  it('stays at half in between', () => {
    expect(newShare(checks(['wrong', 'known', 'known', 'wrong', 'correct', 'known']), now)).toBe(0.5);
  });

  it('looks only at the first answer of each item and only at the last 20 checks', () => {
    const old = checks(Array(20).fill('wrong'));
    const later = Array.from({ length: 20 }, (_, i) => event(`w-n${i}`, 'known', new Date(now.getTime() - (20 - i) * 1e3).toISOString()));
    const repeats = old.map((e) => event(e.itemId, 'correct', new Date(now.getTime() - 500).toISOString()));
    expect(newShare([...old, ...later, ...repeats], now)).toBe(0.75);
  });

  it('ignores own marks and items that started with a card', () => {
    const marks = Array.from({ length: 10 }, (_, i) => ({ ...event(`w-m${i}`, 'wrong', daysAgo(1)), exercise: 'manual' as const }));
    const cards = Array.from({ length: 10 }, (_, i) => event(`w-i${i}`, 'intro', daysAgo(1)));
    expect(newShare([...marks, ...cards, ...checks(Array(6).fill('known'))], now)).toBe(0.75);
  });
});

test('matching pairs never replace writing exercises', () => {
  const items = many(40);
  const events = items.map((it, i) => event(it.id, 'known', daysAgo(20 + (i % 7))));
  for (let seed = 1; seed < 15; seed++) {
    const s = buildSession({ items, states: computeStates(events), events, now, hasVoice: true, rng: seeded(seed) });
    const writing = s.filter((e) => e.kind === 'type-el' || e.kind === 'fill-letters' || e.kind === 'build-word');
    const paired = new Set(s.flatMap((e) => (e.kind === 'pairs' ? e.items.map((w) => w.id) : [])));
    expect(writing.some((e) => 'item' in e && paired.has(e.item.id))).toBe(false);
  }
});

const at = (itemId: string, result: ReviewEvent['result'], when: string, exercise: ExerciseKind): ReviewEvent =>
  ({ ...event(itemId, result, when), exercise });
const freshIds = (s: ReturnType<typeof buildSession>) => s.filter((e) => e.check).map((e) => ('item' in e ? e.item.id : ''));

test('new words of a fresh lesson come before the rest of the notebook', () => {
  const items = lessonItems(['L01', 'L02', 'L03'], 30);
  const s = buildSession({ items, states: new Map(), events: [], now, hasVoice: true, rng: seeded(4), recentLessons: new Set(['L03']) });
  expect(freshIds(s).every((id) => id.startsWith('w-L03-'))).toBe(true);
});

test('at most two new words from one set of look-alike meanings (numbers) in a session', () => {
  const nums = Array.from({ length: 10 }, (_, i) => word(`w-n${i}`, `αριθμός${'α'.repeat(i + 1)}`, `число ${i}`, { tags: ['числа'] }));
  const items = [...nums, ...many(30)];
  const s = buildSession({ items, states: new Map(), events: [], now, hasVoice: true, rng: seeded(4) });
  expect(freshIds(s).filter((id) => id.startsWith('w-n'))).toHaveLength(2);
});

test('opposites are not introduced together; the second waits until the first is learnt', () => {
  const open = word('w-open', 'ανοιχτός', 'открытый', { opposite: 'w-closed' });
  const closed = word('w-closed', 'κλειστός', 'закрытый', { opposite: 'w-open' });
  const items = [open, closed, ...many(30)];
  const s = buildSession({ items, states: new Map(), events: [], now, hasVoice: true, rng: seeded(4) });
  const ids = freshIds(s);
  expect(ids).toContain('w-open');
  expect(ids).not.toContain('w-closed');
  // the first one failed and is still being learnt: the second still waits
  const events = [event('w-open', 'wrong', daysAgo(1))];
  const s2 = buildSession({ items, states: computeStates(events), events, now, hasVoice: true, rng: seeded(4) });
  expect(freshIds(s2)).not.toContain('w-closed');
});

test('a due recall comes before a due recognition of the same word, once', () => {
  const items = many(5);
  const events = [at('w-x0', 'correct', daysAgo(30), 'type-el')];
  const s = buildSession({ items, states: computeStates(events), events, now, hasVoice: true, rng: seeded(4) });
  const mine = s.filter((e) => 'item' in e && e.item.id === 'w-x0' && !e.check);
  expect(mine).toHaveLength(1);
  expect(skillOf(mine[0].kind as ExerciseKind)).toBe('recall');
});

test('a review answered wrong gets two more tries later in the session', () => {
  const items = many(5);
  const events = items.map((it) => event(it.id, 'known', daysAgo(30)));
  const s = buildSession({ items, states: computeStates(events), events, now, hasVoice: true, rng: seeded(4) });
  const reviews = s.filter((e) => 'item' in e && !e.check);
  expect(reviews.length).toBeGreaterThan(0);
  for (const e of reviews) expect(e.onWrong).toHaveLength(2);
});

test('a word forgotten again and again is met with its card first (once a day)', () => {
  const items = many(3);
  const events = [0, 3, 6, 9, 12].map((d, i) => event('w-x0', i === 0 ? 'correct' : 'wrong', daysAgo(40 - d)));
  expect(computeStates(events).get('w-x0')!.lapses).toBeGreaterThanOrEqual(LEECH_LAPSES);
  const s = buildSession({ items, states: computeStates(events), events, now, hasVoice: true, rng: seeded(4) });
  const i = s.findIndex((e) => e.kind === 'intro' && e.item.id === 'w-x0');
  expect(i).toBeGreaterThanOrEqual(0);
  const next = s[i + 1];
  expect('item' in next && next.item.id).toBe('w-x0');
  const seen = [...events, { ...event('w-x0', 'intro', new Date(now.getTime() - 3600e3).toISOString()), exercise: 'intro' as const }];
  const s2 = buildSession({ items, states: computeStates(seen), events: seen, now, hasVoice: true, rng: seeded(4) });
  expect(s2.some((e) => e.kind === 'intro')).toBe(false);
});
