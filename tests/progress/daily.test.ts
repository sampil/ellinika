import { dailyStats, minutesByDay } from '../../src/progress/daily';
import { event } from '../fixtures';

/** n answers every `gap` seconds from a local time. */
const burst = (y: number, m: number, d: number, h: number, n: number, gap = 20) =>
  Array.from({ length: n }, (_, i) => event(`w-${d}-${i}`, 'correct', new Date(y, m - 1, d, h, 0, i * gap).toISOString()));

test('practice time sums the gaps between answers; long pauses do not count', () => {
  const evs = [...burst(2026, 12, 8, 10, 31), ...burst(2026, 12, 8, 18, 31)];
  // 30 gaps × 20 s twice = 20 min, plus a little for the first answer of each stretch
  const m = minutesByDay(evs).get('2026-12-08')!;
  expect(m).toBeGreaterThan(20);
  expect(m).toBeLessThan(21);
});

test('a streak counts days in a row with at least 5 minutes; today counts once reached', () => {
  const evs = [...burst(2026, 12, 6, 10, 20), ...burst(2026, 12, 7, 10, 20), ...burst(2026, 12, 8, 10, 5)];
  expect(dailyStats(evs, new Date(2026, 11, 8, 20)).streak).toBe(2);
  const more = [...evs, ...burst(2026, 12, 8, 11, 20)];
  expect(dailyStats(more, new Date(2026, 11, 8, 20))).toMatchObject({ streak: 3 });
  // a missed day breaks it
  expect(dailyStats(evs, new Date(2026, 11, 10, 20)).streak).toBe(0);
});
