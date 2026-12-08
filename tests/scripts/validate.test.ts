import { validate } from '../../scripts/validate';

const lessons = [{ id: 'L01', title: 'Приветствия', pages: ['IMG_4218'] }];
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
