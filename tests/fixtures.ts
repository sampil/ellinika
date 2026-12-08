import type { Item, Phrase, Word } from '../src/content/types';
import type { ReviewEvent } from '../src/progress/store';

export const word = (id: string, el: string, ru: string, over: Partial<Word> = {}): Word => ({
  id, type: 'word', el, ru: [ru], pos: 'other', tags: [], lesson: 'L01', ...over,
});
export const noun = (id: string, el: string, ru: string, article: Word['article']): Word =>
  word(id, el, ru, { pos: 'noun', article });
export const phrase = (id: string, el: string, ru: string, over: Partial<Phrase> = {}): Phrase => ({
  id, type: 'phrase', el, ru: [ru], tags: [], lesson: 'L01', ...over,
});

export const POOL: Item[] = [
  noun('w-thalassa', 'θάλασσα', 'море', 'η'),
  noun('w-spiti', 'σπίτι', 'дом', 'το'),
  noun('w-kipos', 'κήπος', 'сад', 'ο'),
  noun('w-porta', 'πόρτα', 'дверь', 'η'),
  noun('w-parathyro', 'παράθυρο', 'окно', 'το'),
  word('w-grafo', 'γράφω', 'пишу', { pos: 'verb' }),
  word('w-diavazo', 'διαβάζω', 'читаю', { pos: 'verb' }),
  word('w-trogo', 'τρώω', 'ем', { pos: 'verb' }),
  word('w-pino', 'πίνω', 'пью', { pos: 'verb' }),
  word('w-thalassa-2', 'πέλαγος', 'море', { pos: 'noun', article: 'το' }),
  phrase('p-ti-kaneis', 'Τι κάνεις;', 'Как дела?'),
  phrase('p-kala-efcharisto', 'Καλά, ευχαριστώ!', 'Хорошо, спасибо!'),
];

/** Deterministic PRNG (mulberry32). */
export function seeded(seed = 1): () => number {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let n = 0;
export const event = (itemId: string, result: ReviewEvent['result'], at: string): ReviewEvent => ({
  id: `e${n++}`, profileId: 'semyon', itemId, exercise: result === 'intro' ? 'intro' : 'choose-ru',
  result, at, deviceId: 'd1',
});
