import { createEmptyCard, fsrs, generatorParameters, Rating, type Card, type Grade } from 'ts-fsrs';
import type { ExerciseKind, ReviewEvent, Result } from '../progress/store';

export type Level = 0 | 1 | 2 | 3 | 4;

/**
 * Two kinds of knowing a word: recognise it (Greek → meaning) and recall it (meaning → Greek).
 * Each has its own memory schedule: picking an answer out of four does not teach writing it.
 */
export type Skill = 'recognize' | 'recall';

export interface SkillState {
  card: Card;
  level: Level;
  /** Times forgotten after having been remembered (and first answers that were wrong). */
  lapses: number;
}

export interface ItemState {
  /** Recognition: the item's main card. */
  card: Card;
  level: Level;
  lapses: number;
  firstSeen: string;
  /** Recall, once started. */
  recall?: SkillState;
}

// Intervals of a day and longer only: repeats within a session are the session's job.
const scheduler = fsrs(generatorParameters({ enable_fuzz: false, enable_short_term: false, request_retention: 0.9 }));

const RECALL_KINDS = new Set<ExerciseKind>(['type-el', 'say', 'dictation', 'fill-letters', 'build-word', 'build-phrase', 'article']);

/** Which skill an exercise trains; cards and own marks train none. */
export function skillOf(kind: ExerciseKind): Skill | null {
  if (kind === 'intro' || kind === 'manual') return null;
  return RECALL_KINDS.has(kind) ? 'recall' : 'recognize';
}

/** focus/unfocus are marks, not answers: they do not change the learning state. */
export const isAnswer = (r: Result) => r !== 'focus' && r !== 'unfocus' && r !== 'intro';

export function ratingFor(r: Exclude<Result, 'focus' | 'unfocus' | 'intro'>): Grade {
  switch (r) {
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

/** The learning day of a moment: a day starts at 4 a.m. local time, so a late session counts for the evening. */
export function dayKey(at: string | Date): string {
  const d = new Date(new Date(at).getTime() - 4 * 3600e3);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function levelOf(card: Card): Level {
  if (card.reps === 0) return 0;
  if (card.stability < 1.5) return 1;
  if (card.stability < 7) return 2;
  if (card.stability <= 21) return 3;
  return 4;
}

/** Probability (0–1) of recalling the item right now. */
export function retrievability(card: Card, now: Date): number {
  return scheduler.get_retrievability(card, now, false);
}

interface Track {
  card: Card;
  lapses: number;
  day: string;
}

/**
 * Replays the review log into per-item, per-skill FSRS state.
 * Only the first answer of a day moves a skill's schedule: later answers that day are practice
 * within a session, their effect on long-term memory is already counted. Own marks always count.
 */
export function computeStates(events: ReviewEvent[]): Map<string, ItemState> {
  const sorted = [...events].sort((a, b) => a.at.localeCompare(b.at));
  const rec = new Map<string, Track>();
  const prod = new Map<string, Track>();
  const firstSeen = new Map<string, string>();

  const apply = (tracks: Map<string, Track>, id: string, at: string, grade: Grade, force: boolean) => {
    const day = dayKey(at);
    const t = tracks.get(id);
    if (t && t.day === day && !force) return;
    const when = new Date(at);
    const card: Card = t?.card ?? (createEmptyCard(when) as Card);
    const wasReview = card.reps > 0;
    const next = scheduler.next(card, when, grade).card;
    const lapse = grade === Rating.Again && (wasReview || !t) ? 1 : 0;
    tracks.set(id, { card: next, lapses: (t?.lapses ?? 0) + lapse, day });
  };

  for (const e of sorted) {
    if (!isAnswer(e.result)) continue;
    const grade = ratingFor(e.result as Exclude<Result, 'focus' | 'unfocus' | 'intro'>);
    if (!firstSeen.has(e.itemId)) firstSeen.set(e.itemId, e.at);
    if (e.exercise === 'manual') {
      // «Знаю» / «Не знаю»: the learner's verdict on both skills
      apply(rec, e.itemId, e.at, grade, true);
      if (grade === Rating.Easy || prod.has(e.itemId)) apply(prod, e.itemId, e.at, grade, true);
      continue;
    }
    const skill = skillOf(e.exercise);
    if (skill === 'recognize') {
      apply(rec, e.itemId, e.at, grade, false);
    } else if (skill === 'recall') {
      apply(prod, e.itemId, e.at, grade, false);
      // who can recall a word recognises it; a miss says nothing about recognising, unless it is all we know
      if (grade !== Rating.Again) apply(rec, e.itemId, e.at, grade === Rating.Hard ? Rating.Hard : Rating.Good, false);
      else if (!rec.has(e.itemId)) apply(rec, e.itemId, e.at, Rating.Again, false);
    }
  }

  const out = new Map<string, ItemState>();
  for (const [id, t] of rec) {
    const p = prod.get(id);
    out.set(id, {
      card: t.card, level: levelOf(t.card), lapses: t.lapses, firstSeen: firstSeen.get(id)!,
      ...(p ? { recall: { card: p.card, level: levelOf(p.card), lapses: p.lapses } } : {}),
    });
  }
  return out;
}
