import { get, set, update } from 'idb-keyval';
import type { ProfileId } from '../profiles/profiles';

export type ExerciseKind =
  | 'intro' | 'choose-ru' | 'choose-el' | 'listen-choose' | 'pairs'
  | 'article' | 'build-phrase' | 'type-el' | 'fill-letters' | 'build-word' | 'fill-gap'
  | 'say' | 'dictation' | 'pic-choose' | 'listen-pic' | 'manual';
/** known — answered a first-time check right on early material: already learned in class. */
export type Result = 'intro' | 'known' | 'correct' | 'almost' | 'wrong' | 'focus' | 'unfocus';

export interface ReviewEvent {
  id: string;
  profileId: ProfileId;
  itemId: string;
  exercise: ExerciseKind;
  result: Result;
  at: string;
  deviceId: string;
}

const key = (profileId: ProfileId) => `log:${profileId}`;

export async function appendEvent(e: ReviewEvent): Promise<void> {
  await update<ReviewEvent[]>(key(e.profileId), (old) => [...(old ?? []), e]);
}

export async function getEvents(profileId: ProfileId): Promise<ReviewEvent[]> {
  const events = (await get<ReviewEvent[]>(key(profileId))) ?? [];
  return [...events].sort((a, b) => a.at.localeCompare(b.at));
}

const syncedKey = (profileId: ProfileId) => `synced:${profileId}`;
const cursorKey = (profileId: ProfileId) => `cursor:${profileId}`;

export async function getPending(profileId: ProfileId): Promise<ReviewEvent[]> {
  const synced = new Set((await get<string[]>(syncedKey(profileId))) ?? []);
  return (await getEvents(profileId)).filter((e) => !synced.has(e.id));
}

export async function markSynced(profileId: ProfileId, ids: string[]): Promise<void> {
  if (!ids.length) return;
  await update<string[]>(syncedKey(profileId), (old) => [...new Set([...(old ?? []), ...ids])]);
}

/** Adds events from other devices (unknown ids only); they count as already synced. */
export async function mergeEvents(profileId: ProfileId, incoming: ReviewEvent[]): Promise<number> {
  let added: ReviewEvent[] = [];
  await update<ReviewEvent[]>(key(profileId), (old) => {
    const known = new Set((old ?? []).map((e) => e.id));
    added = incoming.filter((e) => e.profileId === profileId && !known.has(e.id) && known.add(e.id));
    return [...(old ?? []), ...added];
  });
  await markSynced(profileId, added.map((e) => e.id));
  return added.length;
}

export async function getCursor(profileId: ProfileId): Promise<string | null> {
  return (await get<string>(cursorKey(profileId))) ?? null;
}

export async function setCursor(profileId: ProfileId, cursor: string): Promise<void> {
  await set(cursorKey(profileId), cursor);
}
