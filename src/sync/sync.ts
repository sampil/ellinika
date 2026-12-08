import type { ProfileId } from '../profiles/profiles';
import { getCursor, getPending, markSynced, mergeEvents, setCursor } from '../progress/store';
import type { SyncApi } from './api';

/** Push what this device has not sent yet, then pull what other devices sent. */
export async function syncProfile(api: SyncApi, code: string, profileId: ProfileId): Promise<{ pushed: number; pulled: number }> {
  const pending = await getPending(profileId);
  if (pending.length) {
    await api.push(code, pending);
    await markSynced(profileId, pending.map((e) => e.id));
  }
  const { events, cursor } = await api.pull(code, profileId, await getCursor(profileId));
  const pulled = await mergeEvents(profileId, events);
  if (cursor) await setCursor(profileId, cursor);
  return { pushed: pending.length, pulled };
}
