import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from 'ts-fsrs';
import type { ReviewEvent, Result } from '../progress/store';

export type Level = 0 | 1 | 2 | 3 | 4;

export interface ItemState {
  card: Card;
  level: Level;
  firstSeen: string;
}

const scheduler = fsrs(generatorParameters({ enable_fuzz: false }));

/** focus/unfocus are marks, not answers: they do not change the learning state. */
export const isAnswer = (r: Result) => r !== 'focus' && r !== 'unfocus';

export function ratingFor(r: Exclude<Result, 'focus' | 'unfocus'>): Grade {
  switch (r) {
    case 'intro':
    case 'correct':
      return Rating.Good;
    case 'known':
      return Rating.Easy;
    case 'almost':
      return Rating.Hard;
    case 'wrong':
      return Rating.Again;
  }
}

export function levelOf(card: Card): Level {
  if (card.state === State.New) return 0;
  if (card.state === State.Learning || card.state === State.Relearning) return 1;
  if (card.stability < 7) return 2;
  if (card.stability <= 21) return 3;
  return 4;
}

/** Probability (0–1) of recalling the item right now. */
export function retrievability(card: Card, now: Date): number {
  return scheduler.get_retrievability(card, now, false);
}

/** Replays the review log (sorted by time) into per-item FSRS state. */
export function computeStates(events: ReviewEvent[]): Map<string, ItemState> {
  const sorted = [...events].sort((a, b) => a.at.localeCompare(b.at));
  const cards = new Map<string, { card: Card; firstSeen: string }>();
  for (const e of sorted) {
    if (e.result === 'focus' || e.result === 'unfocus') continue;
    const at = new Date(e.at);
    const entry = cards.get(e.itemId) ?? { card: createEmptyCard(at), firstSeen: e.at };
    entry.card = scheduler.next(entry.card, at, ratingFor(e.result)).card;
    cards.set(e.itemId, entry);
  }
  const out = new Map<string, ItemState>();
  for (const [id, { card, firstSeen }] of cards) out.set(id, { card, level: levelOf(card), firstSeen });
  return out;
}
