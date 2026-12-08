import { get, update } from 'idb-keyval';
import type { ProfileId } from '../profiles/profiles';

export type ExerciseKind =
  | 'intro' | 'choose-ru' | 'choose-el' | 'listen-choose' | 'pairs'
  | 'article' | 'build-phrase' | 'type-el';
export type Result = 'intro' | 'correct' | 'almost' | 'wrong';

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
