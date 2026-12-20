import type { Item, Phrase, Word } from '../content/types';
import { normalize, stripTonos } from '../text/greek';
import { acceptedAnswers, closeMeaning, soundsAlike } from './meaning';
import { hasExactPicture, pictureKey } from '../content/picture';
import type { Skill } from '../srs/srs';

/**
 * First meeting with an item in the app: a quick test instead of a card, because most of the
 * notebook was already studied in class. easy — counts as known (Easy) when answered right.
 * A wrong answer brings the card and three more tries spread over the session (learning steps).
 */
export interface Check {
  easy: boolean;
  card: Exercise;
  steps: Exercise[];
}

type Base =
  | { kind: 'intro'; item: Item }
  | { kind: 'choose-ru' | 'choose-el' | 'listen-choose'; item: Item; options: Item[] }
  | { kind: 'pairs'; items: Word[] }
  | { kind: 'article'; item: Word }
  | { kind: 'build-phrase'; item: Phrase; tiles: string[] }
  /** accept — Greek of synonyms: the Russian prompt fits them too, so typing one is right. */
  | { kind: 'type-el'; item: Word; accept?: string[]; /** other words that sound the same: writing one is not a slip */ others?: string[] }
  /** Word with some letters hidden; bank = hidden letters + lookalikes. gaps index lettersOf(el). */
  | { kind: 'fill-letters'; item: Word; gaps: number[]; bank: string[] }
  /** Assemble the word from its shuffled letters plus 2 lookalikes. */
  | { kind: 'build-word'; item: Word; letters: string[] }
  /** A phrase with one word missing (gap indexes the phrase's words); pick the word or its form. */
  | { kind: 'fill-gap'; item: Item; phrase: Phrase; gap: number; options: string[] }
  /** Say it aloud, then see and hear the answer and grade yourself. prompt — what the question shows. */
  | { kind: 'say'; item: Item; prompt: 'ru' | 'picture' }
  /** Hear it, write it. */
  | { kind: 'dictation'; item: Item }
  /** An exact picture, pick the Greek word. */
  | { kind: 'pic-choose'; item: Word; options: Item[] }
  /** Hear a word, pick its picture out of four. */
  | { kind: 'listen-pic'; item: Word; options: Word[] };

export type Exercise = Base & {
  check?: Check;
  /** More tries later in the session when the answer is wrong (never for a retry itself). */
  onWrong?: Exercise[];
};

export interface ExerciseOpts {
  hasVoice: boolean;
  rng: () => number;
  /** The learner may speak aloud now: «Скажи вслух» is offered. */
  aloud?: boolean;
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

/**
 * Wrong options that look like real alternatives: same topic (tag), same part of speech,
 * same lesson and similar length of the text shown on the button. A little randomness keeps
 * options from repeating, but never lets a clearly different one win over similar ones.
 */
function distractors(item: Item, pool: Item[], rng: () => number, kind: Exercise['kind']): Item[] {
  const ru = new Set(item.ru.map((r) => r.toLowerCase()));
  const el = normalize(item.el);
  const shown = (i: Item) => (kind === 'choose-ru' ? i.ru[0] : i.el).length;
  const len = shown(item);
  const tags = new Set(item.tags);
  const score = (p: Item) =>
    (p.tags.some((t) => tags.has(t)) ? 3 : 0) +
    (item.type === 'word' && p.type === 'word' && p.pos === item.pos ? 2 : 0) +
    (p.lesson === item.lesson ? 1 : 0) +
    3 * (1 - Math.min(1, Math.abs(shown(p) - len) / Math.max(shown(p), len))) +
    rng() * 0.75;
  const ok = pool.filter(
    (p) =>
      p.id !== item.id && p.type === item.type && !p.retired &&
      normalize(p.el) !== el && !p.ru.some((r) => ru.has(r.toLowerCase())) && !closeMeaning(p, item) &&
      // by ear αυτή and αυτοί are the same word
      !(kind === 'listen-choose' && soundsAlike(p.el, item.el)),
  );
  const ranked = ok.map((p) => ({ p, s: score(p) })).sort((a, b) => b.s - a.s).map((x) => x.p);
  const chosen: Item[] = [];
  for (const p of ranked) {
    if (chosen.some((c) => closeMeaning(c, p) || (kind === 'listen-choose' && soundsAlike(c.el, p.el)))) continue;
    chosen.push(p);
    if (chosen.length === 3) break;
  }
  return chosen;
}

/** Letters of a Greek string, one per character (NFC, so letters with tonos stay whole). */
export function lettersOf(s: string): string[] {
  return Array.from(s.normalize('NFC'));
}

const VOWELS = new Set(lettersOf('αεηιουωάέήίόύώϊϋΐΰΑΕΗΙΟΥΩΆΈΉΊΌΎΏ'));
/** Letters easy to mix up when spelling Greek: same sound, other tonos, similar consonants. */
const LOOKALIKE: Record<string, string> = {
  α: 'εά', ε: 'αηέ', η: 'ιυή', ι: 'ηυί', υ: 'ιηύ', ο: 'ωό', ω: 'οώ',
  ά: 'αέ', έ: 'εή', ή: 'ηί', ί: 'ιή', ύ: 'υί', ό: 'οώ', ώ: 'ωό',
  β: 'φπ', γ: 'κχ', δ: 'θτ', θ: 'δτ', κ: 'γχ', χ: 'κγ', π: 'φβ', φ: 'πβ', τ: 'θδ',
  ξ: 'κζ', ζ: 'σξ', λ: 'ρ', ρ: 'λ', μ: 'ν', ν: 'μ', σ: 'ζ', ς: 'σ', ψ: 'σ',
};
const isLetter = (c: string) => /\p{L}/u.test(c);

function lookalikes(letters: string[], want: number, rng: () => number, avoid: Set<string>): string[] {
  const out: string[] = [];
  const cands = shuffle(letters, rng).flatMap((l) => lettersOf(LOOKALIKE[l.toLowerCase()] ?? ''));
  for (const c of [...cands, ...shuffle(lettersOf('αεηιουω'), rng)]) {
    if (out.length === want) break;
    if (!avoid.has(c) && !out.includes(c)) out.push(c);
  }
  return out;
}

function fillLetters(item: Word, rng: () => number): Exercise {
  const letters = lettersOf(item.el);
  const idx = letters.map((c, i) => (isLetter(c) ? i : -1)).filter((i) => i >= 0);
  const n = idx.length <= 3 ? 1 : idx.length <= 6 ? 2 : 3;
  // vowels are where Greek spelling is hard: they are 3 times as likely to be hidden
  const weighted = idx.map((i) => ({ i, w: rng() * (VOWELS.has(letters[i]) ? 3 : 1) })).sort((a, b) => b.w - a.w);
  const gaps = weighted.slice(0, n).map((x) => x.i).sort((a, b) => a - b);
  const hidden = gaps.map((g) => letters[g]);
  const extra = lookalikes(hidden, Math.max(2, n), rng, new Set(hidden));
  return { kind: 'fill-letters', item, gaps, bank: shuffle([...hidden, ...extra], rng) };
}

function buildWord(item: Word, rng: () => number): Exercise {
  const letters = lettersOf(item.el);
  const extra = lookalikes(letters, 2, rng, new Set(letters));
  let bank = shuffle([...letters, ...extra], rng);
  for (let t = 0; t < 5 && bank.slice(0, letters.length).join('') === item.el; t++) bank = shuffle(bank, rng);
  return { kind: 'build-word', item, letters: bank };
}

const canBuildWord = (w: Word) => !/\s/.test(w.el) && lettersOf(w.el).length >= 3 && lettersOf(w.el).length <= 12;

/** Words of a phrase as written, with the core (no edge punctuation) for comparing. */
export function wordsOf(p: Phrase): { raw: string; core: string }[] {
  return p.el.split(/\s+/).filter(Boolean).map((raw) => ({ raw, core: raw.replace(EDGE_PUNCT, '') }));
}

const stem = (w: string) => stripTonos(normalize(w)).replace(/ν$/, '');

/**
 * Wrong options for a missing word: other forms of the same word met in the notebook
 * (same beginning: είμαι/είσαι/είναι, το/τον/της), then words of similar length.
 * Forms that differ only by a final ν (τη/την) count as the same and are never offered.
 */
function gapOptions(answer: string, pool: Item[], rng: () => number): string[] | null {
  const a = normalize(answer);
  const all = new Map<string, string>();
  for (const i of pool) {
    if (i.retired) continue;
    const words = i.type === 'phrase' ? wordsOf(i).map((w) => w.core) : i.el.split(/\s+/);
    for (const w of words) if (w && isLetter(lettersOf(w)[0]) && !all.has(normalize(w))) all.set(normalize(w), w.toLocaleLowerCase('el'));
  }
  const cands = [...all.entries()].filter(([n]) => n !== a && stem(n) !== stem(a));
  const sa = stripTonos(a);
  // short words change more at the end (το/τον/της, είμαι/είσαι/είναι): compare fewer first letters
  const prefix = sa.length <= 3 ? 1 : sa.length <= 6 ? 2 : 3;
  const spread = sa.length <= 3 ? 1 : 3;
  const forms = cands.filter(([n]) => stripTonos(n).slice(0, prefix) === sa.slice(0, prefix) && Math.abs(n.length - a.length) <= spread);
  const similar = cands
    .filter(([n]) => !forms.some(([f]) => f === n))
    .map(([n, w]) => ({ w, s: Math.abs(n.length - a.length) + rng() * 2 }))
    .sort((x, y) => x.s - y.s)
    .map((x) => x.w);
  const chosen = [...shuffle(forms.map(([, w]) => w), rng), ...similar].slice(0, 3);
  if (chosen.length < 3) return null;
  const cap = answer[0] !== answer[0].toLocaleLowerCase('el');
  const shown = chosen.map((w) => (cap ? w[0].toLocaleUpperCase('el') + w.slice(1) : w));
  return shuffle([answer, ...shown], rng);
}

/** Phrase with a missing word. For a word item: a phrase that uses this exact word. */
function fillGap(item: Item, pool: Item[], rng: () => number): Exercise | null {
  const phrases = item.type === 'phrase'
    ? [item]
    : pool.filter((p): p is Phrase => p.type === 'phrase' && !p.retired && wordsOf(p).some((w) => normalize(w.core) === normalize(item.el)));
  for (const p of shuffle(phrases, rng)) {
    const words = wordsOf(p);
    if (words.length < 2) continue;
    const slots = words
      .map((w, i) => ({ w, i }))
      .filter(({ w }) => lettersOf(w.core).length >= 2 && isLetter(lettersOf(w.core)[0]) && /^\p{L}+$/u.test(w.core))
      .filter(({ w }) => item.type === 'phrase' || normalize(w.core) === normalize(item.el));
    for (const { w, i } of shuffle(slots, rng)) {
      const options = gapOptions(w.core, pool, rng);
      if (options) return { kind: 'fill-gap', item, phrase: p, gap: i, options };
    }
  }
  return null;
}

/** Short enough to write down by ear. */
const canDictate = (i: Item) => i.el.split(/\s+/).length <= 4;

/**
 * Exercises by skill and level. Recognition: from picking a translation to picking by ear.
 * Recall: from filling letters to writing and saying the word with nothing to pick from.
 * «Скажи вслух» is in twice: it is the quickest full recall, and speaking is half the exam.
 */
function kindsFor(item: Item, skill: Skill, level: number, opts: ExerciseOpts): Base['kind'][] {
  if (level <= 0 && skill === 'recognize') return ['intro'];
  const v = opts.hasVoice;
  const say = opts.aloud ? (['say', 'say'] as const) : [];
  const listen = v ? (['listen-choose'] as const) : [];
  if (item.type === 'phrase') {
    if (skill === 'recognize') return level <= 1 ? ['choose-ru'] : ['choose-ru', 'fill-gap', ...listen];
    const dict = v && canDictate(item) ? (['dictation'] as const) : [];
    if (level <= 1) return ['build-phrase', ...say];
    return level === 2 ? ['build-phrase', ...say, ...dict] : [...say, ...dict, 'build-phrase', 'fill-gap'];
  }
  const pic = hasExactPicture(item) ? (['pic-choose'] as const) : [];
  const listenPic = v && hasExactPicture(item) ? (['listen-pic'] as const) : [];
  if (skill === 'recognize') {
    if (level <= 1) return ['choose-ru', 'choose-el', ...pic];
    if (level === 2) return ['choose-ru', 'choose-el', ...listen, ...pic, ...listenPic, 'fill-gap'];
    return [...listen, ...listen, ...listenPic, ...pic, 'fill-gap', 'choose-ru'];
  }
  const article = item.pos === 'noun' && item.article ? (['article'] as const) : [];
  const build = canBuildWord(item) ? (['build-word'] as const) : [];
  const dict = v ? (['dictation'] as const) : [];
  if (level <= 1) return ['fill-letters', ...build, ...article, ...say];
  if (level === 2) return ['fill-letters', ...build, 'type-el', ...article, ...say, ...dict];
  return ['type-el', 'type-el', ...say, ...dict, 'fill-letters'];
}

function typeEl(item: Word, pool: Item[]): Exercise {
  const accept = acceptedAnswers(item, pool);
  const others = pool
    .filter((p) => p.id !== item.id && !p.retired && soundsAlike(p.el, item.el) && !accept.includes(p.el))
    .map((p) => p.el);
  return { kind: 'type-el', item, ...(accept.length ? { accept } : {}), ...(others.length ? { others } : {}) };
}

/** Other words with exact pictures, unlike the item's: same topic first. */
function pictureOptions(item: Word, pool: Item[], rng: () => number): Word[] {
  const key = pictureKey(item);
  const tags = new Set(item.tags);
  const cands = pool.filter((p): p is Word =>
    p.type === 'word' && p.id !== item.id && !p.retired && hasExactPicture(p) && pictureKey(p) !== key &&
    !closeMeaning(p, item) && !soundsAlike(p.el, item.el));
  const ranked = shuffle(cands, rng).sort((a, b) => Number(b.tags.some((t) => tags.has(t))) - Number(a.tags.some((t) => tags.has(t))));
  const chosen: Word[] = [];
  for (const p of ranked) {
    if (chosen.some((c) => pictureKey(c) === pictureKey(p) || closeMeaning(c, p) || soundsAlike(c.el, p.el))) continue;
    chosen.push(p);
    if (chosen.length === 3) break;
  }
  return chosen;
}

export function makeIntro(item: Item): Exercise {
  return { kind: 'intro', item };
}

export function makeExercise(item: Item, skill: Skill, level: number, pool: Item[], opts: ExerciseOpts): Exercise {
  const kind = pick(kindsFor(item, skill, level, opts), opts.rng);
  const fallback = (): Exercise =>
    item.type === 'word' ? (skill === 'recall' ? fillLetters(item, opts.rng) : typeEl(item, pool))
      : { kind: 'build-phrase', item, tiles: buildTiles(item, pool, opts.rng) };
  switch (kind) {
    case 'intro':
      return { kind, item };
    case 'article':
      return { kind, item: item as Word };
    case 'type-el':
      return typeEl(item as Word, pool);
    case 'fill-letters':
      return fillLetters(item as Word, opts.rng);
    case 'build-word':
      return buildWord(item as Word, opts.rng);
    case 'say':
      return { kind, item, prompt: hasExactPicture(item) && opts.rng() < 0.4 ? 'picture' : 'ru' };
    case 'dictation':
      return { kind, item };
    case 'fill-gap':
      return fillGap(item, pool, opts.rng) ??
        (item.type === 'word'
          ? (skill === 'recall' ? fillLetters(item, opts.rng) : makeExercise(item, skill, 1, pool, opts))
          : { kind: 'build-phrase', item, tiles: buildTiles(item, pool, opts.rng) });
    case 'build-phrase':
      return { kind, item: item as Phrase, tiles: buildTiles(item as Phrase, pool, opts.rng) };
    case 'listen-pic': {
      const d = pictureOptions(item as Word, pool, opts.rng);
      if (d.length === 3) return { kind, item: item as Word, options: shuffle([item as Word, ...d], opts.rng) };
      return makeChoice('listen-choose', item, pool, opts, fallback);
    }
    case 'pic-choose':
    case 'choose-ru':
    case 'choose-el':
    case 'listen-choose':
      return makeChoice(kind, item, pool, opts, fallback);
    default:
      throw new Error(`unexpected kind ${kind}`);
  }
}

function makeChoice(
  kind: 'pic-choose' | 'choose-ru' | 'choose-el' | 'listen-choose', item: Item, pool: Item[], opts: ExerciseOpts,
  fallback: () => Exercise,
): Exercise {
  const key = pictureKey(item);
  // a picture question must have one answer: no other option drawn the same way
  const d = distractors(item, kind === 'pic-choose' ? pool.filter((p) => pictureKey(p) !== key) : pool, opts.rng,
    kind === 'pic-choose' ? 'choose-el' : kind);
  if (d.length < 3) return fallback();
  const options = shuffle([item, ...d], opts.rng);
  return kind === 'pic-choose' ? { kind, item: item as Word, options } : { kind, item, options };
}
