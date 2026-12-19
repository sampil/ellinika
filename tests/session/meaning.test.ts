import { acceptedAnswers, closeMeaning, soundsAlike } from '../../src/session/meaning';
import { makeExercise, type Exercise } from '../../src/session/exercises';
import { buildSession } from '../../src/session/session';
import { computeStates } from '../../src/srs/srs';
import { event, seeded, word } from '../fixtures';

const w = (id: string, el: string, ...ru: string[]) => word(id, el, ru[0], { ru });

describe('close meanings', () => {
  test('a shared meaning, or one meaning inside another, is close', () => {
    expect(closeMeaning(w('a', 'πάω', 'идти'), w('b', 'πηγαίνω', 'идти', 'ходить'))).toBe(true);
    expect(closeMeaning(w('a', 'σε', 'в', 'на'), w('b', 'πάνω σε', 'на (сверху)'))).toBe(true);
    expect(closeMeaning(w('a', 'τηλέφωνο', 'телефон'), w('b', 'κινητό', 'мобильный телефон'))).toBe(true);
    expect(closeMeaning(w('a', 'ζω', 'жить'), w('b', 'μένω', 'жить (где-то)'))).toBe(true);
    expect(closeMeaning(w('a', 'τέλεια', 'отлично!', 'супер!'), w('b', 'ωραία', 'Отлично!'))).toBe(true);
  });
  test('different notes in brackets keep meanings apart', () => {
    expect(closeMeaning(w('a', 'αυτοί', 'они (м. р.)'), w('b', 'αυτές', 'они (ж. р.)'))).toBe(false);
    expect(closeMeaning(w('a', 'τρώω', 'есть (кушать)'), w('b', 'υπάρχει', 'имеется', 'есть (существует)'))).toBe(false);
    expect(closeMeaning(w('a', 'μετά', 'после'), w('b', 'μου', 'мой (после сущ.)'))).toBe(false);
    expect(closeMeaning(w('a', 'σπίτι', 'дом'), w('b', 'κήπος', 'сад'))).toBe(false);
  });
});

test('αυτή and αυτοί sound the same; αυτός does not', () => {
  expect(soundsAlike('αυτή', 'αυτοί')).toBe(true);
  expect(soundsAlike('αυτή', 'αυτός')).toBe(false);
  expect(soundsAlike('πότε', 'ποτέ')).toBe(false);
});

test('typing a synonym is accepted, but not a word with another note in brackets', () => {
  const items = [
    w('w-kamia', 'καμιά φορά', 'иногда'),
    w('w-merikes', 'μερικές φορές', 'иногда'),
    w('w-kapou', 'κάπου κάπου', 'иногда', 'время от времени'),
    w('w-meno', 'μένω', 'жить (где-то)'),
    w('w-zo', 'ζω', 'жить'),
    w('w-aftoi', 'αυτοί', 'они (м. р.)'),
    w('w-aftes', 'αυτές', 'они (ж. р.)'),
    w('w-pote', 'πότε', 'когда?'),
    w('w-otan', 'όταν', 'когда (в придаточном)'),
  ];
  expect(acceptedAnswers(items[0], items).sort()).toEqual(['κάπου κάπου', 'μερικές φορές']);
  expect(acceptedAnswers(items[3], items)).toEqual(['ζω']);
  expect(acceptedAnswers(items[5], items)).toEqual([]);
  expect(acceptedAnswers(items[7], items)).toEqual([]);
});

const PREPS = [
  w('w-se', 'σε', 'в', 'на'), w('w-pano-se', 'πάνω σε', 'на (сверху)'), w('w-apo', 'από', 'из', 'от'),
  w('w-me', 'με', 'с'), w('w-gia', 'για', 'о', 'для', 'за'), w('w-mechri', 'μέχρι', 'до'),
  w('w-prin', 'πριν', 'раньше', 'до'), w('w-choris', 'χωρίς', 'без'), w('w-anti', 'αντί', 'вместо'),
  w('w-afti', 'αυτή', 'она'), w('w-aftoi', 'αυτοί', 'они (м. р.)'), w('w-aftos', 'αυτός', 'он'),
];

test('no option is a synonym of the answer or of another option', () => {
  for (let s = 1; s <= 200; s++) {
    for (const item of PREPS) {
      const e = makeExercise(item, 'recognize', 1, PREPS, { hasVoice: true, rng: seeded(s) });
      if (!('options' in e) || typeof e.options[0] === 'string') continue;
      const opts = e.options as typeof PREPS;
      for (const a of opts) for (const b of opts) if (a !== b) expect(closeMeaning(a, b)).toBe(false);
    }
  }
});

test('«что ты слышишь?» never offers a word that sounds the same', () => {
  for (let s = 1; s <= 300; s++) {
    const e = makeExercise(PREPS[9], 'recognize', 2, PREPS, { hasVoice: true, rng: seeded(s) });
    if (e.kind !== 'listen-choose') continue;
    expect(e.options.map((o) => o.id)).not.toContain('w-aftoi');
  }
});

test('«найди пары» never puts two words with the same meaning together', () => {
  const now = new Date('2026-12-08T12:00:00');
  const items = [
    w('w-pao', 'πάω', 'идти'), w('w-pigaino', 'πηγαίνω', 'идти', 'ходить'),
    ...['дом', 'сад', 'море', 'окно', 'дверь', 'стол', 'вино', 'суп'].map((ru, i) => w(`w-${i}`, `λέξη${'α'.repeat(i + 1)}`, ru)),
  ];
  const ago = new Date(now.getTime() - 30 * 864e5).toISOString();
  const events = items.flatMap((it) => [event(it.id, 'correct', ago), event(it.id, 'correct', ago)]);
  for (let s = 1; s <= 100; s++) {
    const session = buildSession({ items, states: computeStates(events), events, now, hasVoice: false, rng: seeded(s) });
    for (const e of session as Exercise[]) {
      if (e.kind !== 'pairs') continue;
      const ids = e.items.map((i) => i.id);
      expect(ids.includes('w-pao') && ids.includes('w-pigaino')).toBe(false);
    }
  }
});
