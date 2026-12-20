import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clear } from 'idb-keyval';
import { App } from '../../src/ui/App';
import { getEvents } from '../../src/progress/store';
import { getReports } from '../../src/reports/reports';
import { setCurrentProfile } from '../../src/profiles/profiles';
import type { Topic } from '../../src/content/types';
import { noun, word } from '../fixtures';

const items = [
  noun('w-thalassa', 'θάλασσα', 'море', 'η'),
  noun('w-spiti', 'σπίτι', 'дом', 'το'),
  word('w-se', 'σε', 'в', { tags: ['предлоги'], example: { el: 'Μένω σε ένα μικρό σπίτι.', ru: 'Я живу в маленьком доме.' } }),
  word('w-apo', 'από', 'из', { tags: ['предлоги'] }),
  word('w-me', 'με', 'с', { tags: ['предлоги'] }),
];
const topics: Topic[] = [{ id: 'predlogi', title: 'Предлоги', emoji: '📍', tags: ['предлоги'] }];
const content = { items, topics, lessons: [{ id: 'L01', title: 'Тест', added: '2026-12-08', pages: [] }] };

beforeEach(async () => { await clear(); setCurrentProfile('semyon'); });

test('home lists topics; a topic shows its words and starts a session only with them', async () => {
  const user = userEvent.setup();
  render(<App content={content} api={null} />);
  await user.click(await screen.findByRole('button', { name: /Предлоги/ }));
  const list = await screen.findByRole('list', { name: 'Слова' });
  expect(within(list).getAllByRole('listitem')).toHaveLength(3);
  await user.click(screen.getByRole('button', { name: /^Начать/ }));
  for (let n = 0; n < 3; n++) {
    await screen.findByRole('button', { name: 'Закончить' });
    const box = screen.queryByRole('textbox');
    if (box) {
      await user.type(box, 'λάθος');
      await user.click(screen.getByRole('button', { name: 'Проверить' }));
    } else {
      await user.click(document.querySelector<HTMLButtonElement>('.card .option')!);
    }
    await user.click(await screen.findByRole('button', { name: 'Дальше' }));
    const intro = screen.queryByRole('button', { name: 'Понятно!' });
    if (intro) await user.click(intro);
  }
  const ids = new Set((await getEvents('semyon')).map((e) => e.itemId));
  expect(ids.size).toBeGreaterThan(0);
  for (const id of ids) expect(['w-se', 'w-apo', 'w-me']).toContain(id);
});

test('a word can be marked «знаю» and «подтянуть» from the topic list', async () => {
  const user = userEvent.setup();
  render(<App content={content} api={null} />);
  await user.click(await screen.findByRole('button', { name: /Предлоги/ }));
  await user.click(await screen.findByRole('button', { name: /σε/ }));
  await user.click(screen.getByRole('button', { name: 'Знаю' }));
  await waitFor(async () => expect((await getEvents('semyon')).map((e) => e.result)).toEqual(['known']));
  expect(await screen.findByLabelText(/^σε: выучено/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /σε/ }));
  await user.click(screen.getByRole('button', { name: 'Подтянуть' }));
  expect(await screen.findByLabelText(/^σε: подтянуть/)).toBeInTheDocument();
});

test('«Все слова» searches by Greek and by Russian', async () => {
  const user = userEvent.setup();
  render(<App content={content} api={null} />);
  await user.click(await screen.findByRole('button', { name: /Все слова/ }));
  await user.type(screen.getByRole('searchbox'), 'мор');
  expect(within(screen.getByRole('list', { name: 'Слова' })).getAllByRole('listitem')).toHaveLength(1);
  await user.clear(screen.getByRole('searchbox'));
  await user.type(screen.getByRole('searchbox'), 'σπιτι');
  expect(within(screen.getByRole('list', { name: 'Слова' })).getByText('το σπίτι')).toBeInTheDocument();
});

test('after an answer there are no own marks, but a complaint can be left', async () => {
  const user = userEvent.setup();
  render(<App content={{ ...content, items: [items[0]] }} api={null} />);
  await user.click(await screen.findByRole('button', { name: /^Начать/ }));
  await user.type(await screen.findByRole('textbox'), 'λάθος');
  await user.click(screen.getByRole('button', { name: 'Проверить' }));
  const panel = await screen.findByRole('status');
  expect(within(panel).queryByRole('button', { name: 'Подтянуть' })).toBeNull();
  expect(within(panel).queryByRole('button', { name: 'Знаю' })).toBeNull();
  await user.click(within(panel).getByRole('button', { name: 'Пожаловаться' }));
  const sheet = await screen.findByRole('dialog', { name: 'Пожаловаться' });
  expect(within(sheet).getByRole('button', { name: 'Отправить' })).toBeDisabled();
  await user.click(within(sheet).getByRole('button', { name: 'Картинка не та' }));
  await user.type(within(sheet).getByLabelText('Комментарий'), 'тут волна, а не море');
  await user.click(within(sheet).getByRole('button', { name: 'Отправить' }));
  expect(await screen.findByText(/Жалоба сохранена/)).toBeInTheDocument();
  const [r] = await getReports('semyon');
  expect(r).toMatchObject({ itemId: 'w-thalassa', reasons: ['picture'], comment: 'тут волна, а не море', where: expect.any(String), profileId: 'semyon' });
  expect(r.context).toContain('w-thalassa: θάλασσα — море');
  expect((await getEvents('semyon')).map((e) => e.result)).toEqual(['wrong']);
});

test('a word in the list can be complained about', async () => {
  const user = userEvent.setup();
  render(<App content={content} api={null} />);
  await user.click(await screen.findByRole('button', { name: /Предлоги/ }));
  await user.click(await screen.findByRole('button', { name: /σε/ }));
  await user.click(screen.getByRole('button', { name: 'Пожаловаться' }));
  await user.click(screen.getByRole('button', { name: 'Удалить слово' }));
  await user.click(screen.getByRole('button', { name: 'Отправить' }));
  await waitFor(async () => expect((await getReports('semyon')).map((r) => [r.itemId, r.where, r.reasons])).toEqual([['w-se', 'list', ['remove']]]));
});

test('tapping a word in the list shows its usage example', async () => {
  const user = userEvent.setup();
  render(<App content={content} api={null} />);
  await user.click(await screen.findByRole('button', { name: /Предлоги/ }));
  expect(screen.queryByText('Μένω σε ένα μικρό σπίτι.')).not.toBeInTheDocument();
  await user.click(await screen.findByRole('button', { name: /σε/ }));
  expect(screen.getByText('Μένω σε ένα μικρό σπίτι.')).toBeInTheDocument();
  expect(screen.getByText('Я живу в маленьком доме.')).toBeInTheDocument();
});
