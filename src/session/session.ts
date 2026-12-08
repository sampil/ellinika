import type { Item, Word } from '../content/types';
import type { ReviewEvent } from '../progress/store';
import { focusSet } from '../progress/marks';
import { closeMeaning } from './meaning';
import { retrievability, type ItemState } from '../srs/srs';
import { makeExercise, shuffle, type Check, type Exercise } from './exercises';

export interface SessionInput {
  items: Item[];
  states: Map<string, ItemState>;
  events: ReviewEvent[];
  now: Date;
  hasVoice: boolean;
  rng: () => number;
  size?: number;
  /** The whole notebook, for answer options and notebook order (when items is a topic). */
  pool?: Item[];
}

/** Items answered this recently are not pulled in again as "weak" ones. */
const RECENT_MS = 20 * 60 * 1000;

const CHECK_WINDOW = 20;

/**
 * Share of new material in a session, from the recent knowledge checks (the first answer to an
 * item that did not start with a card): ≥80% right → 3/4, under 50% → 1/4, otherwise half.
 */
export function newShare(events: ReviewEvent[], _now: Date): number {
  const first = new Map<string, ReviewEvent>();
  for (const e of [...events].sort((a, b) => a.at.localeCompare(b.at))) {
    if (!first.has(e.itemId)) first.set(e.itemId, e);
  }
  const checks = [...first.values()]
    .filter((e) => e.exercise !== 'manual' && e.exercise !== 'intro' && e.result !== 'intro')
    .slice(-CHECK_WINDOW);
  if (checks.length < 5) return 0.5;
  const right = checks.filter((e) => e.result === 'known' || e.result === 'correct').length / checks.length;
  return right >= 0.8 ? 0.75 : right < 0.5 ? 0.25 : 0.5;
}

/** Lessons in notebook order (as items are sorted); the first half counts as well known. */
function easyLessons(items: Item[]): Set<string> {
  const order = [...new Set(items.map((i) => i.lesson))];
  return new Set(order.slice(0, Math.ceil(order.length / 2)));
}

const PAIRABLE = new Set<Exercise['kind']>(['choose-ru', 'choose-el', 'listen-choose', 'article']);

/** Replace 5 single exercises (never writing ones) on level≥2 words with one matching-pairs exercise. */
function withPairs(exs: Exercise[], states: Map<string, ItemState>): Exercise[] {
  const eligible = exs.filter(
    (e) => PAIRABLE.has(e.kind) && 'item' in e && e.item.type === 'word' &&
      (states.get(e.item.id)?.level ?? 0) >= 2,
  );
  // two words with the same meaning in one board could be matched either way
  const used: Exercise[] = [];
  for (const e of eligible) {
    const it = (e as { item: Word }).item;
    if (used.some((u) => closeMeaning((u as { item: Word }).item, it))) continue;
    used.push(e);
    if (used.length === 5) break;
  }
  if (used.length < 5) return exs;
  const pairs: Exercise = { kind: 'pairs', items: used.map((e) => ('item' in e ? e.item : null) as Word) };
  const rest = exs.filter((e) => !used.includes(e));
  return [pairs, ...rest];
}

function insertAt<T>(xs: T[], i: number, x: T): void {
  xs.splice(i, 0, x);
}

/**
 * A session is always available and sits at the edge of what is known:
 * due reviews first, then the rest is split between new material (in notebook order)
 * and the weakest already-met items (lowest recall probability), skipping ones just answered.
 */
function plan(input: Omit<SessionInput, 'hasVoice' | 'rng'>) {
  const { items, states, events, now } = input;
  const size = input.size ?? 12;
  const live = items.filter((i) => !i.retired);
  const due = live
    .filter((i) => {
      const s = states.get(i.id);
      return s && s.card.due.getTime() <= now.getTime();
    })
    .sort((a, b) => states.get(a.id)!.card.due.getTime() - states.get(b.id)!.card.due.getTime())
    .slice(0, size);
  const dueIds = new Set(due.map((i) => i.id));

  const lastSeen = new Map<string, number>();
  for (const e of events) {
    if (e.exercise === 'manual') continue; // own marks are not practice
    lastSeen.set(e.itemId, Math.max(lastSeen.get(e.itemId) ?? 0, Date.parse(e.at)));
  }
  const focus = focusSet(events);
  const focusFirst = (a: Item, b: Item) => Number(focus.has(b.id)) - Number(focus.has(a.id));

  const freshAll = live.filter((i) => !states.has(i.id)).sort(focusFirst);
  const weakAll = live
    .filter((i) => states.has(i.id) && !dueIds.has(i.id) && now.getTime() - (lastSeen.get(i.id) ?? 0) > RECENT_MS)
    .map((i) => ({ i, r: retrievability(states.get(i.id)!.card, now) - (focus.has(i.id) ? 1 : 0) }))
    .sort((a, b) => a.r - b.r)
    .map((x) => x.i);

  const room = size - due.length;
  let nNew = Math.min(freshAll.length, Math.ceil(room * newShare(events, now)));
  const nWeak = Math.min(weakAll.length, room - nNew);
  nNew = Math.min(freshAll.length, room - nWeak);
  let weak = weakAll.slice(0, nWeak);
  if (!due.length && !nNew && !weak.length) {
    // Всё только что повторено — всё равно дать позаниматься: самые слабые, даже недавние.
    weak = live
      .filter((i) => states.has(i.id))
      .sort((a, b) => retrievability(states.get(a.id)!.card, now) - retrievability(states.get(b.id)!.card, now))
      .slice(0, size);
  }
  return { live, due, weak, fresh: freshAll.slice(0, nNew), freshLeft: freshAll.length };
}

/** Numbers for the home screen: due reviews, new items left in the notebook, learned (level ≥ 2). */
export function todayCounts(input: Omit<SessionInput, 'hasVoice' | 'rng'>) {
  const { due, freshLeft } = plan(input);
  const learned = input.items.filter((i) => !i.retired && (input.states.get(i.id)?.level ?? 0) >= 2).length;
  return { due: due.length, fresh: freshLeft, learned };
}

export function buildSession(input: SessionInput): Exercise[] {
  const { states, hasVoice, rng } = input;
  const { due, weak, fresh } = plan(input);
  const live = (input.pool ?? input.items).filter((i) => !i.retired);
  const opts = { hasVoice, rng };

  const reviews = withPairs(
    [...due, ...weak].map((i) => makeExercise(i, states.get(i.id)!.level, live, opts)),
    states,
  );
  const seq = shuffle(reviews, rng);

  const easy = easyLessons(input.pool ?? input.items);
  for (const item of fresh) {
    const test = makeExercise(item, 1, live, opts) as Exercise & { check?: Check };
    test.check = {
      easy: easy.has(item.lesson),
      onFail: [makeExercise(item, 0, live, opts), makeExercise(item, 1, live, opts)],
    };
    insertAt(seq, Math.floor(rng() * (seq.length + 1)), test);
  }
  return seq;
}
