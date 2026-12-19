import type { Item, Word } from '../content/types';
import type { ReviewEvent } from '../progress/store';
import { focusSet } from '../progress/marks';
import { closeMeaning } from './meaning';
import { dayKey, retrievability, type ItemState, type Skill } from '../srs/srs';
import { makeExercise, makeIntro, shuffle, type Exercise } from './exercises';
import type { Card } from 'ts-fsrs';

export interface SessionInput {
  items: Item[];
  states: Map<string, ItemState>;
  events: ReviewEvent[];
  now: Date;
  hasVoice: boolean;
  rng: () => number;
  /** The learner may speak aloud («Скажи вслух»). */
  aloud?: boolean;
  size?: number;
  /** The whole notebook, for answer options and notebook order (when items is a topic). */
  pool?: Item[];
  /** Lessons added lately: their new words come first, while the lesson is fresh. */
  recentLessons?: Set<string>;
}

/** About five minutes. */
export const SESSION_SIZE = 20;

/** Items answered this recently are not pulled in again as "weak" ones. */
const RECENT_MS = 20 * 60 * 1000;

const CHECK_WINDOW = 20;

/** A word forgotten this many times gets its card again before the exercise. */
export const LEECH_LAPSES = 4;

/** Sets of look-alike meanings: learnt together they get mixed up, so at most 2 new per session. */
const CONFUSABLE_TAGS = ['числа', 'цвета', 'предлоги', 'вопросы', 'национальности', 'языки', 'страны', 'союзы', 'время'];
const MAX_NEW_PER_SET = 2;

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

const PAIRABLE = new Set<Exercise['kind']>(['choose-ru', 'choose-el', 'listen-choose', 'pic-choose']);

/** Replace 5 single recognition exercises on level≥2 words with one matching-pairs exercise. */
function withPairs(groups: Exercise[][], states: Map<string, ItemState>): Exercise[][] {
  const eligible = groups.filter((g) => {
    const e = g[g.length - 1];
    return g.length === 1 && PAIRABLE.has(e.kind) && 'item' in e && e.item.type === 'word' && (states.get(e.item.id)?.level ?? 0) >= 2;
  });
  // two words with the same meaning in one board could be matched either way
  const used: Exercise[][] = [];
  for (const g of eligible) {
    const it = (g[0] as { item: Word }).item;
    if (used.some((u) => closeMeaning((u[0] as { item: Word }).item, it))) continue;
    used.push(g);
    if (used.length === 5) break;
  }
  if (used.length < 5) return groups;
  const pairs: Exercise = { kind: 'pairs', items: used.map((g) => (g[0] as { item: Word }).item) };
  return [[pairs], ...groups.filter((g) => !used.includes(g))];
}

interface Unit {
  item: Item;
  skill: Skill;
  level: number;
}

const cardOf = (s: ItemState, skill: Skill): Card | undefined => (skill === 'recall' ? s.recall?.card : s.card);

/**
 * A session sits at the edge of what is known:
 * due reviews first (recall before recognition: recalling a word also proves recognising it),
 * then the rest is split between new material and the weakest already-met items.
 * New material: new items (fresh lessons first, then the notebook), and starting to recall
 * items that are already recognised well.
 */
function plan(input: Omit<SessionInput, 'hasVoice' | 'rng'>) {
  const { items, states, events, now } = input;
  const size = input.size ?? SESSION_SIZE;
  const live = items.filter((i) => !i.retired);
  const t = now.getTime();
  const isDue = (c?: Card) => !!c && c.due.getTime() <= t;

  const dueAll: (Unit & { at: number })[] = [];
  for (const i of live) {
    const s = states.get(i.id);
    if (!s) continue;
    const skill: Skill | null = isDue(s.recall?.card) ? 'recall' : isDue(s.card) ? 'recognize' : null;
    if (!skill) continue;
    const c = cardOf(s, skill)!;
    dueAll.push({ item: i, skill, level: skill === 'recall' ? s.recall!.level : s.level, at: c.due.getTime() });
  }
  const due = dueAll.sort((a, b) => a.at - b.at).slice(0, size);
  const dueIds = new Set(due.map((u) => u.item.id));

  const lastSeen = new Map<string, number>();
  for (const e of events) {
    if (e.exercise === 'manual') continue; // own marks are not practice
    lastSeen.set(e.itemId, Math.max(lastSeen.get(e.itemId) ?? 0, Date.parse(e.at)));
  }
  const focus = focusSet(events);
  const recent = input.recentLessons ?? new Set<string>();
  const rank = (i: Item) => (focus.has(i.id) ? 0 : recent.has(i.lesson) ? 1 : 2);

  const freshAll = live.map((i, n) => ({ i, n })).filter(({ i }) => !states.has(i.id))
    .sort((a, b) => rank(a.i) - rank(b.i) || a.n - b.n).map((x) => x.i);
  const isRecent = (i: Item) => t - (lastSeen.get(i.id) ?? 0) <= RECENT_MS;
  const recallNewAll = live
    .filter((i) => { const s = states.get(i.id); return s && !s.recall && s.level >= 2 && !dueIds.has(i.id) && !isRecent(i); })
    .sort((a, b) => rank(a) - rank(b) || states.get(b.id)!.card.stability - states.get(a.id)!.card.stability);
  const weakAll = live
    .filter((i) => states.has(i.id) && !dueIds.has(i.id) && !isRecent(i))
    .map((i) => {
      const s = states.get(i.id)!;
      const skill: Skill = s.recall ? 'recall' : 'recognize';
      const r = retrievability(cardOf(s, skill)!, now) - (focus.has(i.id) ? 1 : 0);
      return { item: i, skill, level: skill === 'recall' ? s.recall!.level : s.level, r };
    })
    .sort((a, b) => a.r - b.r);

  const room = size - due.length;
  // new share of the room; the weakest take the rest, and whatever they leave goes back to new
  const want = Math.min(freshAll.length + recallNewAll.length, Math.ceil(room * newShare(events, now)));
  const nWeak = Math.min(weakAll.length, room - want);
  const nNew = Math.min(freshAll.length + recallNewAll.length, room - nWeak);
  let nRecallNew = Math.min(recallNewAll.length, Math.floor(nNew / 2));
  const nFresh = Math.min(freshAll.length, nNew - nRecallNew);
  nRecallNew = Math.min(recallNewAll.length, nNew - nFresh);
  const fresh = pickApart(freshAll, nFresh, states);
  const recallNew: Unit[] = recallNewAll.slice(0, nRecallNew).map((item) => ({ item, skill: 'recall', level: 0 }));
  const starting = new Set(recallNew.map((u) => u.item.id));
  let weak: Unit[] = weakAll.filter((u) => !starting.has(u.item.id)).slice(0, Math.max(0, room - fresh.length - recallNew.length));
  if (!due.length && !fresh.length && !recallNew.length && !weak.length) {
    // Всё только что повторено — всё равно дать позаниматься: самые слабые, даже недавние.
    weak = live
      .filter((i) => states.has(i.id))
      .sort((a, b) => retrievability(states.get(a.id)!.card, now) - retrievability(states.get(b.id)!.card, now))
      .slice(0, size)
      .map((item) => ({ item, skill: 'recognize', level: states.get(item.id)!.level }));
  }
  return { live, due, weak, fresh, recallNew, freshLeft: freshAll.length };
}

/**
 * New items that will not get mixed up: at most MAX_NEW_PER_SET from one set of look-alike
 * meanings (numbers, colours…), and a word whose opposite is new too, or still being learnt,
 * waits for a later session.
 */
function pickApart(cands: Item[], n: number, states: Map<string, ItemState>): Item[] {
  const chosen: Item[] = [];
  const perSet = new Map<string, number>();
  const ids = new Set<string>();
  for (const i of cands) {
    if (chosen.length >= n) break;
    const sets = [...i.tags.filter((g) => CONFUSABLE_TAGS.includes(g)), ...(i.type === 'word' && i.pos === 'pron' ? ['pron'] : [])];
    if (sets.some((g) => (perSet.get(g) ?? 0) >= MAX_NEW_PER_SET)) continue;
    const opp = i.type === 'word' ? i.opposite : undefined;
    if (opp && (ids.has(opp) || (states.has(opp) && states.get(opp)!.level < 2))) continue;
    chosen.push(i);
    ids.add(i.id);
    for (const g of sets) perSet.set(g, (perSet.get(g) ?? 0) + 1);
  }
  // nothing else to learn: better a pair than nothing
  if (chosen.length < n) for (const i of cands) if (chosen.length < n && !ids.has(i.id)) { chosen.push(i); ids.add(i.id); }
  return chosen;
}

/** Numbers for the home screen. */
export function todayCounts(input: Omit<SessionInput, 'hasVoice' | 'rng'>) {
  const { due, freshLeft } = plan(input);
  const live = input.items.filter((i) => !i.retired);
  const learned = live.filter((i) => (input.states.get(i.id)?.level ?? 0) >= 2).length;
  const recalled = live.filter((i) => (input.states.get(i.id)?.recall?.level ?? 0) >= 2).length;
  return { due: due.length, fresh: freshLeft, learned, recalled };
}

function introducedToday(events: ReviewEvent[], id: string, now: Date): boolean {
  const today = dayKey(now);
  return events.some((e) => e.itemId === id && e.exercise === 'intro' && dayKey(e.at) === today);
}

export function buildSession(input: SessionInput): Exercise[] {
  const { states, hasVoice, rng, events, now } = input;
  const { due, weak, fresh, recallNew } = plan(input);
  const live = (input.pool ?? input.items).filter((i) => !i.retired);
  const opts = { hasVoice, rng, aloud: input.aloud ?? false };
  const ex = (u: Unit, level = u.level) => makeExercise(u.item, u.skill, level, live, opts);

  const groups = [...due, ...weak, ...recallNew].map((u): Exercise[] => {
    const main = ex(u);
    // a wrong answer: two more tries, the first an easier one
    main.onWrong = [ex(u, Math.max(1, u.level - 1)), ex(u, Math.max(1, u.level - 1))];
    const s = states.get(u.item.id);
    const lapses = u.skill === 'recall' ? s?.recall?.lapses ?? 0 : s?.lapses ?? 0;
    // a word that keeps slipping away is met again as new: card first, with its hint
    return lapses >= LEECH_LAPSES && !introducedToday(events, u.item.id, now) ? [makeIntro(u.item), main] : [main];
  });
  const seq = shuffle(withPairs(groups, states), rng).flat();

  const easy = easyLessons(input.pool ?? input.items);
  for (const item of fresh) {
    const u: Unit = { item, skill: 'recognize', level: 1 };
    const test = ex(u);
    test.check = { easy: easy.has(item.lesson), card: makeIntro(item), steps: [ex(u), ex(u), ex(u, 2)] };
    const at = Math.floor(rng() * (seq.length + 1));
    // never between a card and its exercise
    const safe = at > 0 && seq[at - 1]?.kind === 'intro' ? at + 1 : at;
    seq.splice(safe, 0, test);
  }
  return seq;
}
