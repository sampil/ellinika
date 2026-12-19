import { dayKey } from '../srs/srs';
import type { ReviewEvent } from './store';

/** Daily goal, minutes; a day counts for the streak from DAY_MIN minutes. */
export const DAY_GOAL = 10;
export const DAY_MIN = 5;
/** A longer pause between answers is a break, not practice. */
const MAX_GAP_S = 45;
/** Time on the first answer of a stretch, seconds. */
const FIRST_S = 8;

/** Minutes of practice per learning day, from the times of answers (works across devices). */
export function minutesByDay(events: ReviewEvent[]): Map<string, number> {
  const times = events.filter((e) => e.exercise !== 'manual').map((e) => Date.parse(e.at)).sort((a, b) => a - b);
  const secs = new Map<string, number>();
  let prev = -Infinity;
  for (const t of times) {
    const gap = (t - prev) / 1000;
    const day = dayKey(new Date(t));
    secs.set(day, (secs.get(day) ?? 0) + (gap <= MAX_GAP_S ? gap : FIRST_S));
    prev = t;
  }
  return new Map([...secs].map(([d, s]) => [d, s / 60]));
}

const prevDay = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d - 1, 12));
};

/** Today's minutes and the streak: days in a row with at least DAY_MIN minutes (today counts once reached). */
export function dailyStats(events: ReviewEvent[], now: Date): { today: number; streak: number } {
  const mins = minutesByDay(events);
  const todayKey = dayKey(now);
  const today = mins.get(todayKey) ?? 0;
  let streak = 0;
  let day = today >= DAY_MIN ? todayKey : prevDay(todayKey);
  while ((mins.get(day) ?? 0) >= DAY_MIN) {
    streak++;
    day = prevDay(day);
  }
  return { today, streak };
}
