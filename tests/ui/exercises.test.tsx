import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Choose } from '../../src/ui/exercises/Choose';
import { TypeGreek } from '../../src/ui/exercises/TypeGreek';
import { BuildPhrase } from '../../src/ui/exercises/BuildPhrase';
import { Article } from '../../src/ui/exercises/Article';
import { Pairs } from '../../src/ui/exercises/Pairs';
import { FillLetters } from '../../src/ui/exercises/FillLetters';
import { BuildWord } from '../../src/ui/exercises/BuildWord';
import { FillGap } from '../../src/ui/exercises/FillGap';
import { noun, phrase, POOL } from '../fixtures';
import type { Word } from '../../src/content/types';

const thalassa = noun('w-thalassa', 'θάλασσα', 'море', 'η');

test('Choose: clicking the right option reports correct', async () => {
  const onDone = vi.fn();
  const options = [thalassa, POOL[1], POOL[2], POOL[3]];
  render(<Choose exercise={{ kind: 'choose-ru', item: thalassa, options }} onDone={onDone} hasVoice={false} />);
  await userEvent.click(screen.getByRole('button', { name: 'море' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'w-thalassa', result: 'correct' })]);
});

test('Choose: clicking a wrong option reports wrong', async () => {
  const onDone = vi.fn();
  const options = [thalassa, POOL[1], POOL[2], POOL[3]];
  render(<Choose exercise={{ kind: 'choose-el', item: thalassa, options }} onDone={onDone} hasVoice={false} />);
  await userEvent.click(screen.getByRole('button', { name: 'το σπίτι' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'w-thalassa', result: 'wrong' })]);
});

test('TypeGreek: no tonos reports almost', async () => {
  const onDone = vi.fn();
  render(<TypeGreek exercise={{ kind: 'type-el', item: thalassa }} onDone={onDone} />);
  await userEvent.type(screen.getByRole('textbox'), 'θαλασσα');
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'w-thalassa', result: 'almost' })]);
});

test('TypeGreek: article plus word is accepted', async () => {
  const onDone = vi.fn();
  render(<TypeGreek exercise={{ kind: 'type-el', item: thalassa }} onDone={onDone} />);
  await userEvent.type(screen.getByRole('textbox'), 'η θάλασσα');
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'w-thalassa', result: 'correct' })]);
});

test('TypeGreek: a synonym that fits the prompt is right too', async () => {
  const onDone = vi.fn();
  const kamia = { ...thalassa, id: 'w-kamia', el: 'καμιά φορά', ru: ['иногда'], article: undefined, pos: 'adv' as const };
  render(<TypeGreek exercise={{ kind: 'type-el', item: kamia, accept: ['μερικές φορές'] }} onDone={onDone} />);
  await userEvent.type(screen.getByRole('textbox'), 'μερικές φορές');
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'w-kamia', result: 'correct' })]);
});

test('BuildPhrase: tiles in the right order report correct', async () => {
  const onDone = vi.fn();
  const p = phrase('p-ti-kaneis', 'Τι κάνεις;', 'Как дела?');
  render(<BuildPhrase exercise={{ kind: 'build-phrase', item: p, tiles: ['κάνεις', 'σπίτι', 'Τι'] }} onDone={onDone} />);
  await userEvent.click(screen.getByRole('button', { name: 'Τι' }));
  await userEvent.click(screen.getByRole('button', { name: 'κάνεις' }));
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'p-ti-kaneis', result: 'correct' })]);
});

test('BuildPhrase: an extra wrong tile makes the answer wrong', async () => {
  const onDone = vi.fn();
  const p = phrase('p-ti-kaneis', 'Τι κάνεις;', 'Как дела?');
  render(<BuildPhrase exercise={{ kind: 'build-phrase', item: p, tiles: ['κάνεις', 'σπίτι', 'Τι'] }} onDone={onDone} />);
  for (const t of ['Τι', 'κάνεις', 'σπίτι']) await userEvent.click(screen.getByRole('button', { name: t }));
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'p-ti-kaneis', result: 'wrong' })]);
});

test('Article: wrong article reports wrong', async () => {
  const onDone = vi.fn();
  render(<Article exercise={{ kind: 'article', item: thalassa }} onDone={onDone} />);
  await userEvent.click(screen.getByRole('button', { name: 'το' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'w-thalassa', result: 'wrong' })]);
});

test('Pairs: matching all on first try reports correct for each', async () => {
  const onDone = vi.fn();
  const items = POOL.slice(0, 5) as Word[];
  render(<Pairs exercise={{ kind: 'pairs', items }} onDone={onDone} />);
  for (const w of items) {
    await userEvent.click(screen.getByRole('button', { name: w.el }));
    await userEvent.click(screen.getByRole('button', { name: w.ru[0] }));
  }
  expect(onDone).toHaveBeenCalledWith(items.map((w) => ({ itemId: w.id, result: 'correct' })));
});

test('BuildPhrase: a phrase with a comma is built from punctuation-free tiles', async () => {
  const onDone = vi.fn();
  const p = phrase('p-kala', 'Καλά, ευχαριστώ!', 'Хорошо, спасибо!');
  render(<BuildPhrase exercise={{ kind: 'build-phrase', item: p, tiles: ['ευχαριστώ', 'Καλά'] }} onDone={onDone} />);
  await userEvent.click(screen.getByRole('button', { name: 'Καλά' }));
  await userEvent.click(screen.getByRole('button', { name: 'ευχαριστώ' }));
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'p-kala', result: 'correct' })]);
});

// θάλασσα: θ ά λ α σ σ α — gaps at 1 (ά) and 3 (α)
test('FillLetters: the right letters in the gaps report correct', async () => {
  const onDone = vi.fn();
  render(<FillLetters exercise={{ kind: 'fill-letters', item: thalassa, gaps: [1, 3], bank: ['ο', 'ά', 'α', 'ε'] }} onDone={onDone} />);
  expect(screen.getByLabelText('Слово с пропусками').textContent).toBe('θ__λ__σσα'.replace(/__/g, '_'));
  await userEvent.click(screen.getByRole('button', { name: 'ά' }));
  await userEvent.click(screen.getByRole('button', { name: 'α' }));
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'w-thalassa', result: 'correct' })]);
});

test('FillLetters: a letter without tonos is almost, a wrong letter is wrong', async () => {
  const onDone = vi.fn();
  const { unmount } = render(<FillLetters exercise={{ kind: 'fill-letters', item: thalassa, gaps: [1, 3], bank: ['α', 'α', 'ε'] }} onDone={onDone} />);
  await userEvent.click(screen.getAllByRole('button', { name: 'α' })[0]);
  await userEvent.click(screen.getAllByRole('button', { name: 'α' })[0]);
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenLastCalledWith([expect.objectContaining({ itemId: 'w-thalassa', result: 'almost' })]);
  unmount();
  render(<FillLetters exercise={{ kind: 'fill-letters', item: thalassa, gaps: [1, 3], bank: ['ά', 'α', 'ε'] }} onDone={onDone} />);
  await userEvent.click(screen.getByRole('button', { name: 'ά' }));
  await userEvent.click(screen.getByRole('button', { name: 'ε' }));
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenLastCalledWith([expect.objectContaining({ itemId: 'w-thalassa', result: 'wrong' })]);
});

test('FillLetters: tapping a filled gap takes the letter back', async () => {
  const onDone = vi.fn();
  render(<FillLetters exercise={{ kind: 'fill-letters', item: thalassa, gaps: [1, 3], bank: ['ε', 'ά', 'α'] }} onDone={onDone} />);
  await userEvent.click(screen.getByRole('button', { name: 'ε' }));
  await userEvent.click(screen.getByRole('button', { name: 'Убрать ε' }));
  await userEvent.click(screen.getByRole('button', { name: 'ά' }));
  await userEvent.click(screen.getByRole('button', { name: 'α' }));
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'w-thalassa', result: 'correct' })]);
});

test('BuildWord: letters in the right order report correct', async () => {
  const onDone = vi.fn();
  const spiti = noun('w-spiti', 'σπίτι', 'дом', 'το');
  render(<BuildWord exercise={{ kind: 'build-word', item: spiti, letters: ['ι', 'τ', 'π', 'ί', 'σ', 'ο', 'η'] }} onDone={onDone} />);
  for (const l of ['σ', 'π', 'ί', 'τ', 'ι']) await userEvent.click(screen.getByRole('button', { name: l }));
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'w-spiti', result: 'correct' })]);
});

test('FillGap: shows the phrase with a gap and reports the picked form', async () => {
  const onDone = vi.fn();
  const p = phrase('p-eimai', 'Είμαι από τη Ρωσία.', 'Я из России.');
  render(<FillGap exercise={{ kind: 'fill-gap', item: p, phrase: p, gap: 0, options: ['Είσαι', 'Είμαι', 'Είναι', 'Είμαστε'] }} onDone={onDone} />);
  expect(screen.getByLabelText('Фраза с пропуском').textContent).toContain('_____ από τη Ρωσία.');
  await userEvent.click(screen.getByRole('button', { name: 'Είσαι' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'p-eimai', result: 'wrong' })]);
  expect(screen.getByLabelText('Фраза с пропуском').textContent).toContain('Είμαι από τη Ρωσία.');
});
