import { makeExercise, tilesOf } from '../../src/session/exercises';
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
  }
});

test('article exercise is never given for a verb', () => {
  const rng = seeded(7);
  const verb = POOL.find((p) => p.id === 'w-grafo')!;
  for (let i = 0; i < 200; i++) {
    expect(makeExercise(verb, 2, POOL, { hasVoice: true, rng }).kind).not.toBe('article');
  }
});

test('tiny pool falls back to typing', () => {
  const pool = [word('w-a', 'α', 'а'), word('w-b', 'β', 'б')];
  expect(makeExercise(pool[0], 1, pool, { hasVoice: true, rng: seeded(1) }).kind).toBe('type-el');
});

test('level 0 is an intro; phrases at level 2 are tile building', () => {
  expect(makeExercise(thalassa, 0, POOL, { hasVoice: true, rng: seeded(1) }).kind).toBe('intro');
  const ex = makeExercise(POOL[10], 2, POOL, { hasVoice: true, rng: seeded(1) });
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
      const ex = makeExercise(p, 2, POOL, { hasVoice: true, rng: seeded(s) });
      if (ex.kind !== 'build-phrase') throw new Error(ex.kind);
      expect(ex.tiles).toHaveLength(5);
      expect(ex.tiles).toEqual(expect.arrayContaining(['Τι', 'κάνεις']));
      const extra = ex.tiles.filter((t) => t !== 'Τι' && t !== 'κάνεις');
      expect(extra).toHaveLength(3);
      expect(new Set(extra.map((t) => t.toLowerCase())).size).toBe(3);
    }
  });

  it('a long phrase gets 2 extra tiles', () => {
    const long = phrase('p-long', 'Το σπίτι είναι κοντά στο πάρκο.', 'x');
    const ex = makeExercise(long, 2, [...POOL, long], { hasVoice: true, rng: seeded(4) });
    if (ex.kind !== 'build-phrase') throw new Error(ex.kind);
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
