import { getDeviceId, type ProfileId } from '../profiles/profiles';
import { appendEvent, type ReviewEvent } from './store';

export type Mark = 'know' | 'dont-know' | 'focus' | 'unfocus';

const RESULT = { know: 'known', 'dont-know': 'wrong', focus: 'focus', unfocus: 'unfocus' } as const;

/** The learner's own verdict on an item; stored in the same append-only log as answers. */
export async function markItem(profileId: ProfileId, itemId: string, mark: Mark): Promise<void> {
  await appendEvent({
    id: crypto.randomUUID(), profileId, itemId, exercise: 'manual', result: RESULT[mark],
    at: new Date().toISOString(), deviceId: getDeviceId(),
  });
}

/** Right answers in a row that take an item off «подтянуть» by themselves. */
export const FOCUS_CLEAR_STREAK = 3;

/**
 * Items marked «хочу подтянуть» and not unmarked since — by hand, or by
 * FOCUS_CLEAR_STREAK right answers in a row in exercises (own marks do not count).
 */
export function focusSet(events: ReviewEvent[]): Set<string> {
  const streak = new Map<string, number>();
  for (const e of [...events].sort((a, b) => a.at.localeCompare(b.at))) {
    if (e.result === 'focus') streak.set(e.itemId, 0);
    else if (e.result === 'unfocus') streak.delete(e.itemId);
    else if (streak.has(e.itemId) && e.exercise !== 'manual' && e.result !== 'intro') {
      const n = e.result === 'correct' || e.result === 'known' ? streak.get(e.itemId)! + 1 : 0;
      if (n >= FOCUS_CLEAR_STREAK) streak.delete(e.itemId);
      else streak.set(e.itemId, n);
    }
  }
  return new Set(streak.keys());
}
