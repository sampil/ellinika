import type { Item, Phrase, Word } from '../content/types';
import { normalize } from '../text/greek';

/**
 * First meeting with an item in the app: a quick test instead of a card, because most of the
 * notebook was already studied in class. easy — counts as known (Easy) when answered right;
 * onFail — the card and a later exercise, shown when the answer is wrong.
 */
export interface Check {
  easy: boolean;
  onFail: [Exercise, Exercise];
}

export type Exercise =
  | { kind: 'intro'; item: Item }
  | { kind: 'choose-ru' | 'choose-el' | 'listen-choose'; item: Item; options: Item[]; check?: Check }
  | { kind: 'pairs'; items: Word[] }
  | { kind: 'article'; item: Word; check?: Check }
  | { kind: 'build-phrase'; item: Phrase; tiles: string[]; check?: Check }
  | { kind: 'type-el'; item: Word; check?: Check };

export interface ExerciseOpts {
  hasVoice: boolean;
  rng: () => number;
}

export function shuffle<T>(xs: T[], rng: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const pick = <T,>(xs: T[], rng: () => number): T => xs[Math.floor(rng() * xs.length)];

const EDGE_PUNCT = /^[.,!;;?…«»"“”:·-]+|[.,!;;?…«»"“”:·-]+$/g;

/** Answer tiles: words of the phrase without edge punctuation (ό,τι and απ' stay intact). */
export function tilesOf(p: Phrase): string[] {
  return (p.tiles ?? p.el.split(/\s+/)).map((t) => t.replace(EDGE_PUNCT, '')).filter(Boolean);
}

/** Answer tiles plus wrong ones: 3 extra for short phrases (≤3 tiles), 2 for longer. */
function buildTiles(p: Phrase, pool: Item[], rng: () => number): string[] {
  const answer = tilesOf(p);
  const taken = new Set(answer.map(normalize));
  const fromPhrases = pool.filter((i): i is Phrase => i.type === 'phrase' && i.id !== p.id && !i.retired).flatMap(tilesOf);
  const fromWords = pool.filter((i) => i.type === 'word' && !i.retired && !/\s/.test(i.el)).map((i) => i.el);
  const want = answer.length <= 3 ? 3 : 2;
  const extra: string[] = [];
  for (const t of [...shuffle(fromPhrases, rng), ...shuffle(fromWords, rng)]) {
    const n = normalize(t);
    if (taken.has(n)) continue;
    taken.add(n);
    extra.push(t);
    if (extra.length === want) break;
  }
  return shuffle([...answer, ...extra], rng);
}

function distractors(item: Item, pool: Item[], rng: () => number): Item[] {
  const ru = new Set(item.ru.map((r) => r.toLowerCase()));
  const el = normalize(item.el);
  const ok = pool.filter(
    (p) =>
      p.id !== item.id && p.type === item.type && !p.retired &&
      normalize(p.el) !== el && !p.ru.some((r) => ru.has(r.toLowerCase())),
  );
  const samePos = item.type === 'word' ? ok.filter((p) => (p as Word).pos === item.pos) : [];
  const rest = ok.filter((p) => !samePos.includes(p));
  const chosen: Item[] = [];
  for (const p of [...shuffle(samePos, rng), ...shuffle(rest, rng)]) {
    if (chosen.some((c) => c.ru.some((r) => p.ru.includes(r)))) continue;
    chosen.push(p);
    if (chosen.length === 3) break;
  }
  return chosen;
}

function kindsFor(item: Item, level: number, hasVoice: boolean): Exercise['kind'][] {
  if (level <= 0) return ['intro'];
  if (item.type === 'phrase') return level === 1 ? ['choose-ru'] : ['build-phrase'];
  const article = item.pos === 'noun' && item.article ? (['article'] as const) : [];
  const listen = hasVoice ? (['listen-choose'] as const) : [];
  switch (level) {
    case 1: return ['choose-ru', 'choose-el'];
    case 2: return ['choose-el', ...listen, ...article];
    case 3: return ['type-el', ...listen, ...article];
    default: return ['type-el'];
  }
}

export function makeExercise(item: Item, level: number, pool: Item[], opts: ExerciseOpts): Exercise {
  const kind = pick(kindsFor(item, level, opts.hasVoice), opts.rng);
  switch (kind) {
    case 'intro':
      return { kind, item };
    case 'article':
      return { kind, item: item as Word };
    case 'type-el':
      return { kind, item: item as Word };
    case 'build-phrase':
      return { kind, item: item as Phrase, tiles: buildTiles(item as Phrase, pool, opts.rng) };
    case 'choose-ru':
    case 'choose-el':
    case 'listen-choose': {
      const d = distractors(item, pool, opts.rng);
      if (d.length < 3) {
        return item.type === 'word'
          ? { kind: 'type-el', item }
          : { kind: 'build-phrase', item, tiles: buildTiles(item, pool, opts.rng) };
      }
      return { kind, item, options: shuffle([item, ...d], opts.rng) };
    }
    default:
      throw new Error(`unexpected kind ${kind}`);
  }
}
