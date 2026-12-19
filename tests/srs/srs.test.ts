import { Rating } from 'ts-fsrs';
import { computeStates, dayKey, ratingFor, skillOf } from '../../src/srs/srs';
import type { ExerciseKind, ReviewEvent } from '../../src/progress/store';
import { event } from '../fixtures';

const ev = (itemId: string, result: ReviewEvent['result'], at: string, exercise: ExerciseKind): ReviewEvent =>
  ({ ...event(itemId, result, at), exercise });

test('empty log gives no states', () => {
  expect(computeStates([]).size).toBe(0);
});

test('a card alone is not an answer: the item stays unmet', () => {
  expect(computeStates([event('w-a', 'intro', '2026-12-08T10:00:00Z')]).has('w-a')).toBe(false);
});

test('a wrong first answer: level 1, due within a day or so', () => {
  const s = computeStates([
    event('w-a', 'wrong', '2026-12-08T10:00:00Z'),
    event('w-a', 'intro', '2026-12-08T10:00:10Z'),
  ]).get('w-a')!;
  expect(s.level).toBe(1);
  expect(s.firstSeen).toBe('2026-12-08T10:00:00Z');
  expect(s.card.due.getTime() - Date.parse('2026-12-08T10:00:00Z')).toBeLessThanOrEqual(2 * 864e5);
});

test('only the first answer of a day moves the schedule: practice later that day does not', () => {
  const once = computeStates([event('w-a', 'wrong', '2026-12-08T10:00:00Z')]).get('w-a')!;
  const more = computeStates([
    event('w-a', 'wrong', '2026-12-08T10:00:00Z'),
    event('w-a', 'correct', '2026-12-08T10:02:00Z'),
    event('w-a', 'correct', '2026-12-08T10:09:00Z'),
  ]).get('w-a')!;
  expect(more.card.due).toEqual(once.card.due);
  expect(more.card.stability).toBe(once.card.stability);
});

test('repeated right answers over weeks raise the level', () => {
  const days = [0, 1, 4, 12, 35, 90];
  const evs = days.map((d) => event('w-a', 'correct', new Date(Date.parse('2026-01-01T10:10:00Z') + d * 864e5).toISOString()));
  expect(computeStates(evs).get('w-a')!.level).toBeGreaterThanOrEqual(3);
});

test('rating mapping', () => {
  expect(ratingFor('correct')).toBe(Rating.Good);
  expect(ratingFor('almost')).toBe(Rating.Hard);
  expect(ratingFor('wrong')).toBe(Rating.Again);
  expect(ratingFor('known')).toBe(Rating.Easy);
});

test('an item known from class skips learning and comes back in about a week or more', () => {
  const s = computeStates([event('w-a', 'known', '2026-12-08T10:00:00Z')]).get('w-a')!;
  expect(s.level).toBe(3);
  expect(s.card.due.getTime() - Date.parse('2026-12-08T10:00:00Z')).toBeGreaterThan(7 * 864e5);
  expect(s.recall).toBeUndefined();
});

test('exercises train one of two skills', () => {
  expect(skillOf('choose-ru')).toBe('recognize');
  expect(skillOf('listen-pic')).toBe('recognize');
  expect(skillOf('pairs')).toBe('recognize');
  expect(skillOf('type-el')).toBe('recall');
  expect(skillOf('say')).toBe('recall');
  expect(skillOf('dictation')).toBe('recall');
  expect(skillOf('intro')).toBeNull();
  expect(skillOf('manual')).toBeNull();
});

test('picking the right option does not count as being able to write the word', () => {
  const s = computeStates([ev('w-a', 'correct', '2026-12-08T10:00:00Z', 'choose-el')]).get('w-a')!;
  expect(s.level).toBe(2);
  expect(s.recall).toBeUndefined();
});

test('recalling a word counts for recognising it too; failing to recall does not undo recognising', () => {
  const recalled = computeStates([ev('w-a', 'correct', '2026-12-08T10:00:00Z', 'type-el')]).get('w-a')!;
  expect(recalled.recall?.level).toBe(2);
  expect(recalled.level).toBe(2);
  const s = computeStates([
    ev('w-a', 'known', '2026-12-01T10:00:00Z', 'choose-ru'),
    ev('w-a', 'wrong', '2026-12-08T10:00:00Z', 'type-el'),
  ]).get('w-a')!;
  expect(s.level).toBe(3);
  expect(s.recall?.level).toBe(1);
});

test('lapses: forgetting a remembered word counts', () => {
  const evs = [0, 3, 6, 9, 12].map((d, i) =>
    event('w-a', i === 0 ? 'correct' : 'wrong', new Date(Date.parse('2026-01-01T10:00:00Z') + d * 864e5).toISOString()));
  expect(computeStates(evs).get('w-a')!.lapses).toBe(4);
});

test('own marks count on both skills, even on a day with answers', () => {
  const s = computeStates([
    ev('w-a', 'wrong', '2026-12-08T10:00:00Z', 'choose-ru'),
    ev('w-a', 'known', '2026-12-08T10:01:00Z', 'manual'),
  ]).get('w-a')!;
  const without = computeStates([ev('w-a', 'wrong', '2026-12-08T10:00:00Z', 'choose-ru')]).get('w-a')!;
  expect(s.card.due.getTime()).toBeGreaterThan(without.card.due.getTime());
  expect(s.recall).toBeDefined();
});

test('a learning day starts at 4 a.m.', () => {
  expect(dayKey(new Date(2026, 11, 8, 2, 30))).toBe('2026-12-07');
  expect(dayKey(new Date(2026, 11, 8, 4, 30))).toBe('2026-12-08');
});
