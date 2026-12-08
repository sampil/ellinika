import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clear } from 'idb-keyval';
import { App } from '../../src/ui/App';
import { getEvents } from '../../src/progress/store';
import { noun } from '../fixtures';

const content = {
  items: [
    noun('w-thalassa', 'θάλασσα', 'море', 'η'),
    noun('w-spiti', 'σπίτι', 'дом', 'το'),
    noun('w-kipos', 'κήπος', 'сад', 'ο'),
  ],
  lessons: [{ id: 'L01', title: 'Тест', pages: [] }],
};

beforeEach(async () => { await clear(); });

test('pick a profile, start, answer an intro: event goes only to that profile', async () => {
  const user = userEvent.setup();
  render(<App content={content} />);
  await user.click(screen.getByRole('button', { name: 'Кэтрин' }));
  expect(await screen.findByLabelText('Новых сегодня: 3')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Начать' }));
  await user.click(await screen.findByRole('button', { name: 'Понятно!' }));
  await waitFor(async () => expect(await getEvents('katherine')).toHaveLength(1));
  expect(await getEvents('semyon')).toHaveLength(0);
});

test('switching profile returns to the picker', async () => {
  const user = userEvent.setup();
  render(<App content={content} />);
  await user.click(screen.getByRole('button', { name: 'Семён' }));
  await user.click(await screen.findByRole('button', { name: 'Сменить' }));
  expect(screen.getByText('Кто занимается?')).toBeInTheDocument();
});
