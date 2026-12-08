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

/** Items marked «хочу подтянуть» (and not unmarked since). */
export function focusSet(events: ReviewEvent[]): Set<string> {
  const set = new Set<string>();
  for (const e of [...events].sort((a, b) => a.at.localeCompare(b.at))) {
    if (e.result === 'focus') set.add(e.itemId);
    if (e.result === 'unfocus') set.delete(e.itemId);
  }
  return set;
}
