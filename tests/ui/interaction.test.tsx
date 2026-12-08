import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { speak } from '../../src/audio/speak';
import { Choose } from '../../src/ui/exercises/Choose';
import { BuildPhrase } from '../../src/ui/exercises/BuildPhrase';
import { Article } from '../../src/ui/exercises/Article';
import { Feedback } from '../../src/ui/Feedback';
import { noun, phrase, POOL } from '../fixtures';

vi.mock('../../src/audio/speak', () => ({ speak: vi.fn(), hasGreekVoice: vi.fn(async () => true) }));
const spoken = () => vi.mocked(speak).mock.calls.map((c) => c[0]);
beforeEach(() => vi.mocked(speak).mockClear());

const thalassa = noun('w-thalassa', 'θάλασσα', 'море', 'η');
const options = [thalassa, POOL[1], POOL[2], POOL[3]];

test('choosing a Greek option says it aloud', async () => {
  render(<Choose exercise={{ kind: 'choose-el', item: thalassa, options }} onDone={() => {}} hasVoice />);
  await userEvent.click(screen.getByRole('button', { name: 'το σπίτι' }));
  expect(spoken()).toEqual(['σπίτι']);
});

test('choosing a translation says the Greek word aloud', async () => {
  render(<Choose exercise={{ kind: 'choose-ru', item: thalassa, options }} onDone={() => {}} hasVoice />);
  await userEvent.click(screen.getByRole('button', { name: 'дом' }));
  expect(spoken().at(-1)).toBe('θάλασσα');
});

test('no Greek voice: nothing is said', async () => {
  render(<Choose exercise={{ kind: 'choose-el', item: thalassa, options }} onDone={() => {}} hasVoice={false} />);
  await userEvent.click(screen.getByRole('button', { name: 'το σπίτι' }));
  expect(spoken()).toEqual([]);
});

test('the picked option stays marked, the right one is shown, and no second answer is possible', async () => {
  const onDone = vi.fn();
  render(<Choose exercise={{ kind: 'choose-el', item: thalassa, options }} onDone={onDone} hasVoice={false} />);
  await userEvent.click(screen.getByRole('button', { name: 'το σπίτι' }));
  expect(screen.getByRole('button', { name: 'το σπίτι' })).toHaveClass('picked', 'wrong');
  expect(screen.getByRole('button', { name: 'η θάλασσα' })).toHaveClass('right');
  await userEvent.click(screen.getByRole('button', { name: 'η θάλασσα' }));
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('a right pick is marked right', async () => {
  render(<Choose exercise={{ kind: 'choose-ru', item: thalassa, options }} onDone={() => {}} hasVoice={false} />);
  await userEvent.click(screen.getByRole('button', { name: 'море' }));
  expect(screen.getByRole('button', { name: 'море' })).toHaveClass('picked', 'right');
});

test('tapping a tile says it aloud', async () => {
  const p = phrase('p-ti-kaneis', 'Τι κάνεις;', 'Как дела?');
  render(<BuildPhrase exercise={{ kind: 'build-phrase', item: p, tiles: ['κάνεις', 'Τι'] }} onDone={() => {}} hasVoice />);
  await userEvent.click(screen.getByRole('button', { name: 'Τι' }));
  expect(spoken()).toEqual(['Τι']);
});

test('picking an article says article and word', async () => {
  render(<Article exercise={{ kind: 'article', item: thalassa }} onDone={() => {}} hasVoice />);
  await userEvent.click(screen.getByRole('button', { name: 'το' }));
  expect(spoken().at(-1)).toBe('το θάλασσα');
  expect(screen.getByRole('button', { name: 'το' })).toHaveClass('picked', 'wrong');
  expect(screen.getByRole('button', { name: 'η' })).toHaveClass('right');
});

test('feedback says the right Greek aloud, after what was already said', () => {
  render(<Feedback exercise={{ kind: 'type-el', item: thalassa }} result="wrong" hasVoice onNext={() => {}} />);
  expect(vi.mocked(speak)).toHaveBeenCalledWith('θάλασσα', { queue: true });
});

test('«Как переводится?» says the Greek word as soon as it is shown', () => {
  render(<Choose exercise={{ kind: 'choose-ru', item: thalassa, options }} onDone={() => {}} hasVoice />);
  expect(spoken()).toEqual(['θάλασσα']);
});

test('without a Greek voice nothing is said', () => {
  render(<Choose exercise={{ kind: 'choose-ru', item: thalassa, options }} onDone={() => {}} hasVoice={false} />);
  expect(spoken()).toEqual([]);
});

test('«Выбери по-гречески» does not say the answer before the choice', () => {
  render(<Choose exercise={{ kind: 'choose-el', item: thalassa, options }} onDone={() => {}} hasVoice />);
  expect(spoken()).toEqual([]);
});

test('the article exercise says the word (without the article) when shown', () => {
  render(<Article exercise={{ kind: 'article', item: thalassa }} onDone={() => {}} hasVoice />);
  expect(spoken()).toEqual(['θάλασσα']);
});

test('after an answer the feedback shows the word\'s usage example', () => {
  const w = { ...thalassa, example: { el: 'Βλέπω τη θάλασσα.', ru: 'Я вижу море.' } };
  render(<Feedback exercise={{ kind: 'type-el', item: w }} result="correct" hasVoice={false} onNext={() => {}} />);
  expect(screen.getByText('Βλέπω τη θάλασσα.')).toBeInTheDocument();
  expect(screen.getByText('Я вижу море.')).toBeInTheDocument();
});
