import { Rating } from 'ts-fsrs';
import { computeStates, ratingFor } from '../../src/srs/srs';
import { event } from '../fixtures';

test('empty log gives no states', () => {
  expect(computeStates([]).size).toBe(0);
});

test('intro puts the item at level 1', () => {
  const s = computeStates([event('w-a', 'intro', '2026-12-08T10:00:00Z')]);
  expect(s.get('w-a')?.level).toBe(1);
  expect(s.get('w-a')?.firstSeen).toBe('2026-12-08T10:00:00Z');
});

test('intro then wrong stays at level 1 and is due within a day', () => {
  const s = computeStates([
    event('w-a', 'intro', '2026-12-08T10:00:00Z'),
    event('w-a', 'wrong', '2026-12-08T10:01:00Z'),
  ]).get('w-a')!;
  expect(s.level).toBe(1);
  expect(s.card.due.getTime() - Date.parse('2026-12-08T10:01:00Z')).toBeLessThan(24 * 3600e3);
});

test('repeated correct answers over weeks raise the level', () => {
  const days = [0, 1, 4, 12, 35, 90];
  const evs = [event('w-a', 'intro', '2026-01-01T10:00:00Z')];
  for (const d of days) evs.push(event('w-a', 'correct', new Date(Date.parse('2026-01-01T10:10:00Z') + d * 864e5).toISOString()));
  expect(computeStates(evs).get('w-a')!.level).toBeGreaterThanOrEqual(3);
});

test('rating mapping', () => {
  expect(ratingFor('intro')).toBe(Rating.Good);
  expect(ratingFor('correct')).toBe(Rating.Good);
  expect(ratingFor('almost')).toBe(Rating.Hard);
  expect(ratingFor('wrong')).toBe(Rating.Again);
  expect(ratingFor('known')).toBe(Rating.Easy);
});

test('an item known from class skips learning and comes back in about two weeks', () => {
  const s = computeStates([event('w-a', 'known', '2026-12-08T10:00:00Z')]).get('w-a')!;
  expect(s.level).toBe(3);
  expect(s.card.due.getTime() - Date.parse('2026-12-08T10:00:00Z')).toBeGreaterThan(7 * 864e5);
});
