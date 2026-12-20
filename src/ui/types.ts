import type { Exercise } from '../session/exercises';
import type { Result } from '../progress/store';
import type { Slip } from '../text/greek';

export interface ItemResult {
  itemId: string;
  result: Result;
  /** Why it is «almost»: only the stress, or only the spelling. */
  slip?: Slip;
  /** What was written, to show the letters that differ. */
  typed?: string;
}

export interface ExerciseProps<K extends Exercise['kind']> {
  exercise: Extract<Exercise, { kind: K }>;
  onDone: (results: ItemResult[]) => void;
  /** A Greek voice is available: say Greek aloud on taps. */
  hasVoice?: boolean;
}
