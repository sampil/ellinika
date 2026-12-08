import type { Item, Word } from '../content/types';
import type { ReviewEvent } from '../progress/store';
import type { ItemState } from '../srs/srs';
import { makeExercise, shuffle, type Exercise } from './exercises';

export interface SessionInput {
  items: Item[];
  states: Map<string, ItemState>;
  events: ReviewEvent[];
  now: Date;
  hasVoice: boolean;
  rng: () => number;
  size?: number;
  newPerDay?: number;
}

export function introducedToday(events: ReviewEvent[], now: Date): number {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return events.filter((e) => e.result === 'intro' && new Date(e.at) >= start).length;
}

/** Replace 5 single exercises on level≥2 words with one matching-pairs exercise. */
function withPairs(exs: Exercise[], states: Map<string, ItemState>): Exercise[] {
  const eligible = exs.filter(
    (e) => e.kind !== 'intro' && e.kind !== 'pairs' && 'item' in e && e.item.type === 'word' &&
      (states.get(e.item.id)?.level ?? 0) >= 2,
  );
  if (eligible.length < 5) return exs;
  const used = eligible.slice(0, 5);
  const pairs: Exercise = { kind: 'pairs', items: used.map((e) => ('item' in e ? e.item : null) as Word) };
  const rest = exs.filter((e) => !used.includes(e));
  return [pairs, ...rest];
}

function insertAt<T>(xs: T[], i: number, x: T): void {
  xs.splice(i, 0, x);
}

function plan(input: Omit<SessionInput, 'hasVoice' | 'rng'>) {
  const { items, states, events, now } = input;
  const size = input.size ?? 12;
  const newPerDay = input.newPerDay ?? 8;
  const live = items.filter((i) => !i.retired);
  const due = live
    .filter((i) => {
      const s = states.get(i.id);
      return s && s.card.due.getTime() <= now.getTime();
    })
    .sort((a, b) => states.get(a.id)!.card.due.getTime() - states.get(b.id)!.card.due.getTime())
    .slice(0, size);
  const newBudget = Math.max(0, Math.min(newPerDay - introducedToday(events, now), size - due.length));
  const fresh = live.filter((i) => !states.has(i.id)).slice(0, newBudget);
  return { live, due, fresh };
}

/** Numbers for the home screen: due reviews, new items today, learned (level ≥ 2). */
export function todayCounts(input: Omit<SessionInput, 'hasVoice' | 'rng'>) {
  const { due, fresh } = plan(input);
  const learned = input.items.filter((i) => !i.retired && (input.states.get(i.id)?.level ?? 0) >= 2).length;
  return { due: due.length, fresh: fresh.length, learned };
}

export function buildSession(input: SessionInput): Exercise[] {
  const { states, hasVoice, rng } = input;
  const { live, due, fresh } = plan(input);
  const opts = { hasVoice, rng };

  const reviews = withPairs(
    due.map((i) => makeExercise(i, states.get(i.id)!.level, live, opts)),
    states,
  );
  const seq = shuffle(reviews, rng);

  for (const item of fresh) {
    const introPos = Math.floor(rng() * (seq.length + 1));
    insertAt(seq, introPos, makeExercise(item, 0, live, opts));
    const followPos = introPos + 1 + Math.floor(rng() * (seq.length - introPos));
    insertAt(seq, followPos, makeExercise(item, 1, live, opts));
  }
  return seq;
}

/** "Ещё повторить": up to `size` random already-seen items, regardless of due date. */
export function buildExtraSession(input: {
  items: Item[];
  states: Map<string, ItemState>;
  hasVoice: boolean;
  rng: () => number;
  size?: number;
}): Exercise[] {
  const { items, states, hasVoice, rng } = input;
  const live = items.filter((i) => !i.retired);
  const seen = shuffle(live.filter((i) => (states.get(i.id)?.level ?? 0) >= 1), rng).slice(0, input.size ?? 12);
  return seen.map((i) => makeExercise(i, states.get(i.id)!.level, live, { hasVoice, rng }));
}
