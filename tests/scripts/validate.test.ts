import { validate } from '../../scripts/validate';

const lessons = [{ id: 'L01', title: 'Приветствия', added: '2026-12-08', pages: ['IMG_4218'] }];
const word = (over: Record<string, unknown> = {}) => ({
  id: 'w-thalassa', type: 'word', el: 'θάλασσα', article: 'η', pos: 'noun',
  ru: ['море'], tags: [], lesson: 'L01', ...over,
});
const phrase = (over: Record<string, unknown> = {}) => ({
  id: 'p-ti-kaneis', type: 'phrase', el: 'Τι κάνεις;', ru: ['Как дела?'], tags: [], lesson: 'L01', ...over,
});
const run = (words: unknown[], phrases: unknown[] = [], lock: string[] = []) =>
  validate({ words, phrases, lessons, lock });

test('valid content has no errors', () => {
  expect(run([word()], [phrase()])).toEqual([]);
});

test('duplicate id is reported', () => {
  expect(run([word(), word()]).join('\n')).toContain('duplicate id w-thalassa');
});

test('locked id missing from items is reported', () => {
  expect(run([word()], [], ['w-thalassa', 'w-x']).join('\n')).toContain(
    'missing locked id w-x (use retired: true)',
  );
});

test('retired item keeps its locked id valid', () => {
  expect(run([word({ retired: true })], [], ['w-thalassa'])).toEqual([]);
});

test('empty ru is reported', () => {
  expect(run([word({ ru: [] })]).join('\n')).toContain('w-thalassa');
});

test('latin letters in el are reported', () => {
  expect(run([word({ el: 'θάλaσσα' })]).join('\n')).toContain('w-thalassa');
});

test('unknown lesson is reported', () => {
  expect(run([word({ lesson: 'L99' })]).join('\n')).toContain('w-thalassa');
});

test('article on a non-noun is reported', () => {
  expect(run([word({ id: 'w-kano', el: 'κάνω', pos: 'verb', article: 'το' })]).join('\n')).toContain('w-kano');
});

test('id not matching the pattern is reported', () => {
  expect(run([word({ id: 'Thalassa' })]).join('\n')).toContain('Thalassa');
  expect(run([], [phrase({ id: 'w-ti-kaneis' })]).join('\n')).toContain('w-ti-kaneis');
});

test('a lesson needs the date it was added (YYYY-MM-DD)', () => {
  const bad = [{ id: 'L01', title: 'x', pages: [] }, { id: 'L02', title: 'y', added: '8.12.2026', pages: [] }];
  const errs = validate({ words: [], phrases: [], lessons: bad, lock: [] }).join('\n');
  expect(errs).toContain('L01: added must be YYYY-MM-DD');
  expect(errs).toContain('L02: added must be YYYY-MM-DD');
});

test('topics: unique ids, need a title and match at least one item', () => {
  const topics = [
    { id: 'sea', title: 'Море', emoji: '🌊', tags: ['море'] },
    { id: 'sea', title: 'Дубль', emoji: '🌊', pos: ['noun'] },
    { id: 'empty', title: 'Пусто', emoji: '∅', tags: ['нет-такого'] },
    { id: 'notitle', emoji: '?', pos: ['noun'] },
  ];
  const errs = validate({ words: [word({ tags: ['море'] })], phrases: [], lessons, lock: [], topics }).join('\n');
  expect(errs).toContain('duplicate topic sea');
  expect(errs).toContain('topic empty matches no items');
  expect(errs).toContain('invalid topic "notitle"');
});

test('pictures: a known scheme, exact only with a picture, no two exact words share one', () => {
  expect(run([word({ pic: 'place:on', exact: true })])).toEqual([]);
  expect(run([word({ pic: 'nonsense' })]).join('\n')).toContain('bad pic');
  expect(run([word({ exact: true })]).join('\n')).toContain('exact needs a word with a picture');
  const errs = run([word({ emoji: '🌊', exact: true }), word({ id: 'w-pelagos', el: 'πέλαγος', emoji: '🌊', exact: true })]);
  expect(errs.join('\n')).toContain('exact picture emoji:🌊 is also w-thalassa');
});

test('opposites point at a word and back', () => {
  const a = word({ id: 'w-a', el: 'α', opposite: 'w-b' });
  expect(run([a, word({ id: 'w-b', el: 'β', opposite: 'w-a' })])).toEqual([]);
  expect(run([a, word({ id: 'w-b', el: 'β' })]).join('\n')).toContain('does not point back');
  expect(run([word({ id: 'w-a', el: 'α', opposite: 'w-zz' })]).join('\n')).toContain('bad opposite');
});
