import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Choose } from '../../src/ui/exercises/Choose';
import { TypeGreek } from '../../src/ui/exercises/TypeGreek';
import { BuildPhrase } from '../../src/ui/exercises/BuildPhrase';
import { Article } from '../../src/ui/exercises/Article';
import { Pairs } from '../../src/ui/exercises/Pairs';
import { noun, phrase, POOL } from '../fixtures';
import type { Word } from '../../src/content/types';

const thalassa = noun('w-thalassa', 'θάλασσα', 'море', 'η');

test('Choose: clicking the right option reports correct', async () => {
  const onDone = vi.fn();
  const options = [thalassa, POOL[1], POOL[2], POOL[3]];
  render(<Choose exercise={{ kind: 'choose-ru', item: thalassa, options }} onDone={onDone} hasVoice={false} />);
  await userEvent.click(screen.getByRole('button', { name: 'море' }));
  expect(onDone).toHaveBeenCalledWith([{ itemId: 'w-thalassa', result: 'correct' }]);
});

test('Choose: clicking a wrong option reports wrong', async () => {
  const onDone = vi.fn();
  const options = [thalassa, POOL[1], POOL[2], POOL[3]];
  render(<Choose exercise={{ kind: 'choose-el', item: thalassa, options }} onDone={onDone} hasVoice={false} />);
  await userEvent.click(screen.getByRole('button', { name: 'το σπίτι' }));
  expect(onDone).toHaveBeenCalledWith([{ itemId: 'w-thalassa', result: 'wrong' }]);
});

test('TypeGreek: no tonos reports almost', async () => {
  const onDone = vi.fn();
  render(<TypeGreek exercise={{ kind: 'type-el', item: thalassa }} onDone={onDone} />);
  await userEvent.type(screen.getByRole('textbox'), 'θαλασσα');
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenCalledWith([{ itemId: 'w-thalassa', result: 'almost' }]);
});

test('TypeGreek: article plus word is accepted', async () => {
  const onDone = vi.fn();
  render(<TypeGreek exercise={{ kind: 'type-el', item: thalassa }} onDone={onDone} />);
  await userEvent.type(screen.getByRole('textbox'), 'η θάλασσα');
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenCalledWith([{ itemId: 'w-thalassa', result: 'correct' }]);
});

test('BuildPhrase: tiles in the right order report correct', async () => {
  const onDone = vi.fn();
  const p = phrase('p-ti-kaneis', 'Τι κάνεις;', 'Как дела?');
  render(<BuildPhrase exercise={{ kind: 'build-phrase', item: p, tiles: ['κάνεις', 'σπίτι', 'Τι'] }} onDone={onDone} />);
  await userEvent.click(screen.getByRole('button', { name: 'Τι' }));
  await userEvent.click(screen.getByRole('button', { name: 'κάνεις' }));
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenCalledWith([{ itemId: 'p-ti-kaneis', result: 'correct' }]);
});

test('BuildPhrase: an extra wrong tile makes the answer wrong', async () => {
  const onDone = vi.fn();
  const p = phrase('p-ti-kaneis', 'Τι κάνεις;', 'Как дела?');
  render(<BuildPhrase exercise={{ kind: 'build-phrase', item: p, tiles: ['κάνεις', 'σπίτι', 'Τι'] }} onDone={onDone} />);
  for (const t of ['Τι', 'κάνεις', 'σπίτι']) await userEvent.click(screen.getByRole('button', { name: t }));
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenCalledWith([{ itemId: 'p-ti-kaneis', result: 'wrong' }]);
});

test('Article: wrong article reports wrong', async () => {
  const onDone = vi.fn();
  render(<Article exercise={{ kind: 'article', item: thalassa }} onDone={onDone} />);
  await userEvent.click(screen.getByRole('button', { name: 'το' }));
  expect(onDone).toHaveBeenCalledWith([{ itemId: 'w-thalassa', result: 'wrong' }]);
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
  expect(onDone).toHaveBeenCalledWith([{ itemId: 'p-kala', result: 'correct' }]);
});
