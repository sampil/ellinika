import type { Exercise } from '../session/exercises';
import type { Result } from '../progress/store';

export interface ItemResult {
  itemId: string;
  result: Result;
}

export interface ExerciseProps<K extends Exercise['kind']> {
  exercise: Extract<Exercise, { kind: K }>;
  onDone: (results: ItemResult[]) => void;
  /** A Greek voice is available: say Greek aloud on taps. */
  hasVoice?: boolean;
}
