import { makeExercise as make, tilesOf, lettersOf, wordsOf, type Exercise, type ExerciseOpts } from '../../src/session/exercises';
import { skillOf, type Skill } from '../../src/srs/srs';
import type { Item } from '../../src/content/types';

const makeExercise = (item: Item, level: number, pool: Item[], opts: ExerciseOpts, skill: Skill = 'recognize') =>
  make(item, skill, level, pool, opts);
const recall = (item: Item, level: number, pool: Item[], opts: ExerciseOpts) => make(item, 'recall', level, pool, opts);
import { normalize } from '../../src/text/greek';
import { phrase, POOL, seeded, word } from '../fixtures';
import type { Word } from '../../src/content/types';

const thalassa = POOL[0] as Word;

test('choose options: 4 unique, include the answer, no shared translation', () => {
  const rng = seeded(3);
  for (let i = 0; i < 50; i++) {
    const ex = makeExercise(thalassa, 1, POOL, { hasVoice: true, rng });
    if (ex.kind !== 'choose-ru' && ex.kind !== 'choose-el') continue;
    const ids = ex.options.map((o) => o.id);
    expect(new Set(ids).size).toBe(4);
    expect(ids).toContain('w-thalassa');
    for (const o of ex.options) {
      if (o.id !== 'w-thalassa') expect(o.ru).not.toContain('море');
    }
  }
});

test('no listening exercises without a greek voice', () => {
  const rng = seeded(5);
  for (let i = 0; i < 200; i++) {
    expect(makeExercise(thalassa, 2, POOL, { hasVoice: false, rng }).kind).not.toBe('listen-choose');
    expect(['dictation', 'listen-pic']).not.toContain(recall(thalassa, 3, POOL, { hasVoice: false, rng }).kind);
  }
});

test('article exercise is never given for a verb', () => {
  const rng = seeded(7);
  const verb = POOL.find((p) => p.id === 'w-grafo')!;
  for (let i = 0; i < 200; i++) {
    expect(recall(verb, 2, POOL, { hasVoice: true, rng }).kind).not.toBe('article');
  }
});

test('tiny pool falls back to typing', () => {
  const pool = [word('w-a', 'α', 'а'), word('w-b', 'β', 'б')];
  expect(makeExercise(pool[0], 1, pool, { hasVoice: true, rng: seeded(1) }).kind).toBe('type-el');
});

/** Retry with other seeds until the wanted kind comes up (the kind is picked at random). */
function until<K extends Exercise['kind']>(kind: K, item: (typeof POOL)[number], level: number, pool = POOL, seed = 1): Extract<Exercise, { kind: K }> {
  for (let s = seed; s < seed + 500; s++) {
    const ex = makeExercise(item, level, pool, { hasVoice: true, rng: seeded(s) }, skillOf(kind) ?? 'recognize');
    if (ex.kind === kind) return ex as Extract<Exercise, { kind: K }>;
  }
  throw new Error(`no ${kind}`);
}

test('level 0 is an intro; a phrase at level 2: recognised in a sentence or by ear, recalled by building or dictation', () => {
  expect(makeExercise(thalassa, 0, POOL, { hasVoice: true, rng: seeded(1) }).kind).toBe('intro');
  const kinds = new Set(Array.from({ length: 60 }, (_, s) => makeExercise(POOL[10], 2, POOL, { hasVoice: true, rng: seeded(s) }).kind));
  // two phrases only: too few options to choose from, so building the phrase stands in
  expect([...kinds].sort()).toEqual(['build-phrase', 'fill-gap']);
  const rkinds = new Set(Array.from({ length: 60 }, (_, s) => recall(POOL[10], 2, POOL, { hasVoice: true, rng: seeded(s), aloud: true }).kind));
  expect([...rkinds].sort()).toEqual(['build-phrase', 'dictation', 'say']);
  const ex = until('build-phrase', POOL[10], 2);
  expect(ex.kind).toBe('build-phrase');
  if (ex.kind === 'build-phrase') expect(ex.tiles).toEqual(expect.arrayContaining(['Τι', 'κάνεις']));
});

describe('build-phrase tiles', () => {
  it('tiles drop edge punctuation but keep ό,τι and απ\'', () => {
    expect(tilesOf(phrase('p-x', 'Καλά, ευχαριστώ!', 'x'))).toEqual(['Καλά', 'ευχαριστώ']);
    expect(tilesOf(phrase('p-y', 'Κάνω ό,τι θέλω.', 'x'))).toEqual(['Κάνω', 'ό,τι', 'θέλω']);
    expect(tilesOf(phrase('p-z', 'Μαθαίνεις απ\' έξω;', 'x'))).toEqual(['Μαθαίνεις', 'απ\'', 'έξω']);
  });

  it('a short phrase gets 3 extra wrong tiles that are not part of the answer', () => {
    const p = POOL.find((i) => i.id === 'p-ti-kaneis')!;
    for (let s = 1; s < 20; s++) {
      const ex = until('build-phrase', p, 2, POOL, s * 31);
      expect(ex.tiles).toHaveLength(5);
      expect(ex.tiles).toEqual(expect.arrayContaining(['Τι', 'κάνεις']));
      const extra = ex.tiles.filter((t) => t !== 'Τι' && t !== 'κάνεις');
      expect(extra).toHaveLength(3);
      expect(new Set(extra.map((t) => t.toLowerCase())).size).toBe(3);
    }
  });

  it('a long phrase gets 2 extra tiles', () => {
    const long = phrase('p-long', 'Το σπίτι είναι κοντά στο πάρκο.', 'x');
    const ex = until('build-phrase', long, 2, [...POOL, long], 4);
    expect(ex.tiles).toHaveLength(8);
  });
});

describe('similar options', () => {
  const short = [phrase('p-s1', 'Γεια σου!', 'Привет!'), phrase('p-s2', 'Ευχαριστώ!', 'Спасибо!'), phrase('p-s3', 'Καληνύχτα!', 'Доброй ночи!')];
  const long = [1, 2, 3, 4, 5].map((n) => phrase(`p-l${n}`, `Μια πολύ μεγάλη πρόταση ${n}`, `Очень длинное предложение про что-то совсем другое номер ${n}`));
  const target = phrase('p-t', 'Τι κάνεις;', 'Как дела?');

  it('translation options have a similar length', () => {
    for (let s = 1; s < 30; s++) {
      const ex = makeExercise(target, 1, [target, ...long, ...short], { hasVoice: true, rng: seeded(s) });
      if (ex.kind !== 'choose-ru') throw new Error(ex.kind);
      expect(ex.options.map((o) => o.id).sort()).toEqual(['p-s1', 'p-s2', 'p-s3', 'p-t']);
    }
  });

  it('a number gets numbers as options, not random words', () => {
    const num = (id: string, el: string, ru: string) => word(id, el, ru, { tags: ['числа'] });
    const pool = [
      num('w-dyo', 'δύο', 'два'), num('w-tria', 'τρία', 'три'), num('w-pente', 'πέντε', 'пять'), num('w-exi', 'έξι', 'шесть'),
      ...POOL.filter((i) => i.type === 'word'),
    ];
    for (let s = 1; s < 30; s++) {
      const ex = makeExercise(pool[0], 1, pool, { hasVoice: true, rng: seeded(s) });
      if (ex.kind !== 'choose-ru' && ex.kind !== 'choose-el') throw new Error(ex.kind);
      expect(ex.options.every((o) => o.tags.includes('числа'))).toBe(true);
    }
  });
});

describe('writing exercises', () => {
  const kinds = (item: (typeof POOL)[number], level: number, n = 300, skill: Skill = 'recall') => {
    const rng = seeded(11);
    return Array.from({ length: n }, () => makeExercise(item, level, POOL, { hasVoice: true, rng }, skill).kind);
  };
  const writing = new Set<Exercise['kind']>(['type-el', 'fill-letters', 'build-word', 'dictation']);

  it('a word on first check is never a writing exercise', () => {
    expect(kinds(thalassa, 1, 300, 'recognize').some((k) => writing.has(k))).toBe(false);
  });

  it('a word met before gets letters to fill and to assemble', () => {
    const k = kinds(thalassa, 2);
    expect(k).toContain('fill-letters');
    expect(k).toContain('build-word');
  });

  it('well-recalled words are written or dictated (when speaking aloud is off)', () => {
    expect(kinds(thalassa, 3).every((k) => writing.has(k))).toBe(true);
    expect(kinds(thalassa, 4)).toContain('dictation');
  });

  it('with speaking aloud on, recall often asks to say the word', () => {
    const rng = seeded(4);
    const k = Array.from({ length: 200 }, () => recall(thalassa, 3, POOL, { hasVoice: true, rng, aloud: true }).kind);
    expect(k.filter((x) => x === 'say').length).toBeGreaterThan(40);
  });

  it('fill-letters hides 1–3 letters by word length and offers them with lookalikes', () => {
    const cases: [string, number][] = [['σε', 1], ['πόρτα', 2], ['παράθυρο', 3]];
    for (const [el, gapsWanted] of cases) {
      const w = word(`w-${el}`, el, 'x', { pos: 'noun' });
      for (let s = 1; s < 20; s++) {
        let ex = recall(w, 4, [w, ...POOL], { hasVoice: false, rng: seeded(s) });
        for (let t = s * 7; ex.kind !== 'fill-letters'; t++) ex = recall(w, 4, [w, ...POOL], { hasVoice: false, rng: seeded(t) });
        const letters = lettersOf(el);
        expect(ex.gaps).toHaveLength(gapsWanted);
        expect(new Set(ex.gaps).size).toBe(gapsWanted);
        const hidden = ex.gaps.map((g) => letters[g]);
        const bank = [...ex.bank];
        for (const h of hidden) {
          const i = bank.indexOf(h);
          expect(i).toBeGreaterThanOrEqual(0);
          bank.splice(i, 1);
        }
        expect(bank.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('fill-letters never hides a space', () => {
    const w = word('w-two', 'καλή μέρα', 'x');
    for (let s = 1; s < 40; s++) {
      const ex = recall(w, 4, [w, ...POOL], { hasVoice: false, rng: seeded(s) });
      if (ex.kind === 'fill-letters') expect(ex.gaps.every((g) => lettersOf(w.el)[g] !== ' ')).toBe(true);
    }
  });

  it('build-word gives all letters of the word plus 2 extra', () => {
    for (let s = 1; s < 60; s++) {
      const ex = recall(thalassa, 2, POOL, { hasVoice: false, rng: seeded(s) });
      if (ex.kind !== 'build-word') continue;
      const bank = [...ex.letters];
      for (const l of lettersOf('θάλασσα')) bank.splice(bank.indexOf(l), 1);
      expect(bank).toHaveLength(2);
    }
  });

  it('no build-word for words with a space', () => {
    const w = word('w-two', 'καλή μέρα', 'x');
    expect(kinds(w, 2).includes('build-word')).toBe(false);
  });
});

describe('missing word in a phrase', () => {
  const pool = [
    phrase('p-eimai', 'Είμαι από τη Ρωσία.', 'Я из России.'),
    phrase('p-eisai', 'Εσύ είσαι εδώ;', 'Ты здесь?'),
    phrase('p-einai', 'Η Άννα είναι στο σπίτι.', 'Анна дома.'),
    phrase('p-eimaste', 'Είμαστε φίλοι.', 'Мы друзья.'),
    phrase('p-tin', 'Βλέπω την πόρτα.', 'Я вижу дверь.'),
    word('w-eimai', 'είμαι', 'быть', { pos: 'verb' }),
    ...POOL,
  ];
  const opts = (s: number) => ({ hasVoice: true, rng: seeded(s) });

  it('options hold the right word once and 3 other words, the gap is a real word of the phrase', () => {
    for (let s = 1; s < 40; s++) {
      const ex = until('fill-gap', pool[2], 3, pool, s * 13);
      const words = wordsOf(ex.phrase);
      const answer = words[ex.gap].core;
      expect(ex.options).toHaveLength(4);
      expect(ex.options.filter((o) => normalize(o) === normalize(answer))).toHaveLength(1);
      expect(new Set(ex.options.map(normalize)).size).toBe(4);
    }
  });

  it('a verb form gets other forms of the same verb as options', () => {
    const ex = (() => {
      for (let s = 1; s < 500; s++) {
        const e = makeExercise(pool[0], 3, pool, opts(s));
        if (e.kind === 'fill-gap' && e.gap === 0) return e;
      }
      throw new Error('no gap on Είμαι');
    })();
    expect(ex.options.map((o) => o.toLowerCase()).sort()).toEqual(['είμαι', 'είμαστε', 'είναι', 'είσαι']);
    expect(ex.options).toContain('Είμαι'); // keeps the capital letter of the sentence start
  });

  it('never offers a form that differs only by a final ν (τη / την)', () => {
    for (let s = 1; s < 300; s++) {
      const e = makeExercise(pool[0], 3, pool, opts(s));
      if (e.kind === 'fill-gap' && wordsOf(e.phrase)[e.gap].core === 'τη') expect(e.options).not.toContain('την');
    }
  });

  it('a word met before is practised inside a phrase that uses it', () => {
    const ex = until('fill-gap', pool[5], 3, pool);
    expect(ex.item.id).toBe('w-eimai');
    expect(normalize(wordsOf(ex.phrase)[ex.gap].core)).toBe('είμαι');
  });
});

test('writing a word: other words that sound the same are known, so writing one of them is not a slip', () => {
  const afti = word('w-afti', 'αυτή', 'она');
  const pool = [afti, word('w-aftoi', 'αυτοί', 'они (м. р.)'), ...POOL];
  const ex = until('type-el', afti, 3, pool);
  expect(ex.others).toEqual(['αυτοί']);
});
