import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Say } from '../../src/ui/exercises/Say';
import { TypeGreek } from '../../src/ui/exercises/TypeGreek';
import { Dictation } from '../../src/ui/exercises/Dictation';
import { ListenPic } from '../../src/ui/exercises/ListenPic';
import { Choose } from '../../src/ui/exercises/Choose';
import { Picture } from '../../src/ui/Picture';
import { SessionScreen, spread } from '../../src/ui/SessionScreen';
import { getEvents } from '../../src/progress/store';
import { clear } from 'idb-keyval';
import { noun, phrase, word } from '../fixtures';
import type { Exercise } from '../../src/session/exercises';

const thalassa = noun('w-thalassa', 'θάλασσα', 'море', 'η');
beforeEach(async () => { await clear(); });

test('Say: the answer is hidden until asked, then the learner grades themself', async () => {
  const onDone = vi.fn();
  const item = { ...thalassa, hint: 'талассотерапия' };
  render(<Say exercise={{ kind: 'say', item, prompt: 'ru' }} onDone={onDone} hasVoice={false} />);
  expect(screen.getByText('море')).toBeInTheDocument();
  expect(screen.queryByText(/η θάλασσα/)).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Показать ответ' }));
  expect(screen.getByText(/η θάλασσα/)).toBeInTheDocument();
  expect(screen.getByText(/талассотерапия/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'С трудом' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'w-thalassa', result: 'almost' })]);
});

test('Say with a picture prompt shows no Russian before the answer', () => {
  const item = { ...word('w-ena', 'ένα', 'один'), pic: 'num:1', exact: true };
  render(<Say exercise={{ kind: 'say', item, prompt: 'picture' }} onDone={() => {}} hasVoice={false} />);
  expect(screen.queryByText('один')).toBeNull();
  expect(screen.getByText('1')).toBeInTheDocument();
});

test('Dictation: punctuation does not count, a missing tonos is almost', async () => {
  const onDone = vi.fn();
  const p = phrase('p-x', 'Καλά, ευχαριστώ!', 'Хорошо, спасибо!');
  const { unmount } = render(<Dictation exercise={{ kind: 'dictation', item: p }} onDone={onDone} />);
  await userEvent.type(screen.getByRole('textbox'), 'καλά ευχαριστώ');
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenLastCalledWith([expect.objectContaining({ itemId: 'p-x', result: 'correct' })]);
  unmount();
  render(<Dictation exercise={{ kind: 'dictation', item: thalassa }} onDone={onDone} />);
  await userEvent.type(screen.getByRole('textbox'), 'θαλασσα');
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenLastCalledWith([expect.objectContaining({ itemId: 'w-thalassa', result: 'almost' })]);
});

test('ListenPic: four pictures, the right one reports correct', async () => {
  const onDone = vi.fn();
  const n = (i: number) => ({ ...word(`w-n${i}`, `λ${i}`, `${i}`), pic: `num:${i}`, exact: true });
  render(<ListenPic exercise={{ kind: 'listen-pic', item: n(2), options: [n(1), n(2), n(3), n(4)] }} onDone={onDone} />);
  const buttons = screen.getAllByRole('button', { name: /Картинка/ });
  expect(buttons).toHaveLength(4);
  await userEvent.click(buttons[1]);
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ itemId: 'w-n2', result: 'correct' })]);
});

test('pic-choose: the picture is the question, no Russian is shown', () => {
  const item = { ...thalassa, emoji: '🌊', exact: true };
  const others = [noun('w-a', 'σπίτι', 'дом', 'το'), noun('w-b', 'κήπος', 'сад', 'ο'), noun('w-c', 'πόρτα', 'дверь', 'η')];
  render(<Choose exercise={{ kind: 'pic-choose', item, options: [item, ...others] }} onDone={() => {}} hasVoice={false} />);
  expect(screen.getByText(/Что на картинке/)).toBeInTheDocument();
  expect(screen.queryByText('море')).toBeNull();
});

test('Picture: a Fluent emoji is an image, a flag stays text, a scheme is drawn', () => {
  const { container, unmount } = render(<Picture item={{ ...thalassa, emoji: '🌊' }} />);
  expect(container.querySelector('img')?.getAttribute('src')).toMatch(/emoji\/1f30a\.webp$/);
  unmount();
  const flag = render(<Picture item={{ ...thalassa, emoji: '🇬🇷' }} />);
  expect(flag.container.querySelector('img')).toBeNull();
  expect(flag.container.textContent).toContain('🇬🇷');
  flag.unmount();
  const drawn = render(<Picture item={{ ...thalassa, pic: 'place:on' }} />);
  expect(drawn.container.querySelector('svg')).not.toBeNull();
});

test('spread puts the card next, and later tries at growing distances, the last at the end', () => {
  const ex = (n: number) => ({ ex: { kind: 'intro', item: word(`w-${n}`, `λ${n}`, `${n}`) } as Exercise, retry: false });
  const q = Array.from({ length: 12 }, (_, i) => ex(i));
  const card = { kind: 'intro', item: thalassa } as Exercise;
  const steps = [1, 2, 3].map(() => ({ kind: 'type-el', item: thalassa }) as Exercise);
  const out = spread(q, 0, [card], steps);
  const at = out.map((e, i) => (e.ex === card || steps.includes(e.ex) ? i : -1)).filter((i) => i >= 0);
  expect(at).toEqual([1, 4, 9, out.length - 1]);
  expect(out).toHaveLength(16);
});

test('after «Скажи вслух» the session goes on without a feedback panel', async () => {
  const user = userEvent.setup();
  render(<SessionScreen profileId="semyon" hasVoice={false} onExit={() => {}} exercises={[
    { kind: 'say', item: thalassa, prompt: 'ru' },
  ]} />);
  await user.click(screen.getByRole('button', { name: 'Показать ответ' }));
  await user.click(screen.getByRole('button', { name: 'Вспомнил' }));
  expect(await screen.findByText('Готово!')).toBeInTheDocument();
  expect((await getEvents('semyon')).map((e) => [e.exercise, e.result])).toEqual([['say', 'correct']]);
});

test('a spelling slip: «almost», the letters written otherwise are marked, one more try at the end', async () => {
  const user = userEvent.setup();
  const parathyro = noun('w-parathyro', 'παράθυρο', 'окно', 'το');
  const other = noun('w-spiti', 'σπίτι', 'дом', 'το');
  render(<SessionScreen profileId="semyon" hasVoice={false} onExit={() => {}} exercises={[
    { kind: 'type-el', item: parathyro, onWrong: [{ kind: 'type-el', item: parathyro }] },
    { kind: 'type-el', item: other },
  ]} />);
  await user.type(screen.getByRole('textbox'), 'παράθιρο');
  await user.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(await screen.findByText(/Вспомнил! Но пишется чуть иначе/)).toBeInTheDocument();
  expect(screen.getByText('υ').tagName).toBe('MARK');
  await user.click(screen.getByRole('button', { name: 'Дальше' }));
  await user.type(await screen.findByRole('textbox'), 'σπίτι');
  await user.click(screen.getByRole('button', { name: 'Проверить' }));
  await user.click(await screen.findByRole('button', { name: 'Дальше' }));
  expect(await screen.findByText('окно')).toBeInTheDocument();
  expect((await getEvents('semyon')).map((e) => e.result)).toEqual(['almost', 'correct']);
});

test('typing another word that only sounds the same is wrong, not a slip', async () => {
  const onDone = vi.fn();
  render(<TypeGreek exercise={{ kind: 'type-el', item: word('w-afti', 'αυτή', 'она'), others: ['αυτοί'] }} onDone={onDone} />);
  await userEvent.type(screen.getByRole('textbox'), 'αυτοί');
  await userEvent.click(screen.getByRole('button', { name: 'Проверить' }));
  expect(onDone).toHaveBeenCalledWith([expect.objectContaining({ result: 'wrong' })]);
});
