import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clear } from 'idb-keyval';
import { App } from '../../src/ui/App';
import { getEvents } from '../../src/progress/store';
import { noun } from '../fixtures';
import { SessionScreen } from '../../src/ui/SessionScreen';
import type { Word } from '../../src/content/types';
import type { Exercise } from '../../src/session/exercises';

const content = {
  items: [
    noun('w-thalassa', 'θάλασσα', 'море', 'η'),
    noun('w-spiti', 'σπίτι', 'дом', 'το'),
    noun('w-kipos', 'κήπος', 'сад', 'ο'),
  ],
  lessons: [{ id: 'L01', title: 'Тест', added: '2026-12-08', pages: [] }],
};

beforeEach(async () => { await clear(); });

test('pick a profile, start, fail the first check: the card follows, events go only to that profile', async () => {
  const user = userEvent.setup();
  render(<App content={content} api={null} />);
  await user.click(screen.getByRole('button', { name: 'Кэтрин' }));
  expect(await screen.findByLabelText('Новых: 3')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /^Начать/ }));
  await user.type(await screen.findByRole('textbox'), 'λάθος');
  await user.click(screen.getByRole('button', { name: 'Проверить' }));
  await user.click(await screen.findByRole('button', { name: 'Дальше' }));
  await user.click(await screen.findByRole('button', { name: 'Понятно!' }));
  await waitFor(async () => expect((await getEvents('katherine')).map((e) => e.result)).toEqual(['wrong', 'intro']));
  expect(await getEvents('semyon')).toHaveLength(0);
});

test('a check answered right on early material is stored as known, later material as correct', async () => {
  const user = userEvent.setup();
  const [thalassa, spiti] = content.items as Word[];
  const check = (easy: boolean, item: Word) => ({
    easy, card: { kind: 'intro' as const, item } as Exercise, steps: [{ kind: 'type-el' as const, item }] as Exercise[],
  });
  render(
    <SessionScreen profileId="semyon" hasVoice={false} onExit={() => {}} exercises={[
      { kind: 'type-el', item: thalassa, check: check(true, thalassa) },
      { kind: 'type-el', item: spiti, check: check(false, spiti) },
    ]} />,
  );
  await user.type(screen.getByRole('textbox'), 'θάλασσα');
  await user.click(screen.getByRole('button', { name: 'Проверить' }));
  await user.click(await screen.findByRole('button', { name: 'Дальше' }));
  await user.type(await screen.findByRole('textbox'), 'σπίτι');
  await user.click(screen.getByRole('button', { name: 'Проверить' }));
  await user.click(await screen.findByRole('button', { name: 'Дальше' }));
  expect(await screen.findByText('Готово!')).toBeInTheDocument();
  expect((await getEvents('semyon')).map((e) => e.result)).toEqual(['known', 'correct']);
});

test('switching profile returns to the picker', async () => {
  const user = userEvent.setup();
  render(<App content={content} api={null} />);
  await user.click(screen.getByRole('button', { name: 'Семён' }));
  await user.click(await screen.findByRole('button', { name: 'Сменить' }));
  expect(screen.getByText('Кто занимается?')).toBeInTheDocument();
});

test('after a session, «Ещё 5 минут» starts the next one right away', async () => {
  const user = userEvent.setup();
  render(<App content={{ items: [content.items[0]], lessons: content.lessons }} api={null} />);
  await user.click(screen.getByRole('button', { name: 'Семён' }));
  await user.click(await screen.findByRole('button', { name: /^Начать/ }));
  await user.type(await screen.findByRole('textbox'), 'θάλασσα');
  await user.click(screen.getByRole('button', { name: 'Проверить' }));
  await user.click(await screen.findByRole('button', { name: 'Дальше' }));
  await user.click(await screen.findByRole('button', { name: 'Ещё 5 минут' }));
  expect(await screen.findByRole('button', { name: 'Закончить' })).toBeInTheDocument();
  expect(screen.queryByText('Готово!')).toBeNull();
});
