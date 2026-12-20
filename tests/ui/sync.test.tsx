import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clear } from 'idb-keyval';
import { addReport, getUnsentReports, type Report } from '../../src/reports/reports';
import { syncProfile } from '../../src/sync/sync';
import { App } from '../../src/ui/App';
import { getPending, type ReviewEvent } from '../../src/progress/store';
import { SyncError, type SyncApi } from '../../src/sync/api';
import { getFamilyCode, setFamilyCode } from '../../src/sync/code';
import { noun } from '../fixtures';

const content = {
  items: [noun('w-thalassa', 'θάλασσα', 'море', 'η'), noun('w-spiti', 'σπίτι', 'дом', 'το'), noun('w-kipos', 'κήπος', 'сад', 'ο')],
  lessons: [{ id: 'L01', title: 'Тест', added: '2026-12-08', pages: [] }],
};

function server(remote: ReviewEvent[] = []) {
  const pushed: ReviewEvent[] = [];
  const api: SyncApi = {
    checkCode: async (c) => c === 'GOOD',
    push: async (c, evs) => { if (c !== 'GOOD') throw new SyncError('bad-code'); pushed.push(...evs); },
    pull: async (c, p) => {
      if (c !== 'GOOD') throw new SyncError('bad-code');
      return { events: remote.filter((e) => e.profileId === p), cursor: 'x' };
    },
  };
  return { api, pushed };
}

beforeEach(async () => { await clear(); });

test('asks for the family code once; a wrong code is rejected', async () => {
  const user = userEvent.setup();
  render(<App content={content} api={server().api} />);
  await user.type(screen.getByLabelText('Семейный код'), 'BAD');
  await user.click(screen.getByRole('button', { name: 'Войти' }));
  expect(await screen.findByText('Неверный код')).toBeInTheDocument();
  await user.clear(screen.getByLabelText('Семейный код'));
  await user.type(screen.getByLabelText('Семейный код'), ' good ');
  await user.click(screen.getByRole('button', { name: 'Войти' }));
  expect(await screen.findByText('Кто занимается?')).toBeInTheDocument();
  expect(getFamilyCode()).toBe('GOOD');
});

test('offline at first entry: code is kept and the app opens', async () => {
  const user = userEvent.setup();
  const api = { ...server().api, checkCode: async () => { throw new SyncError('network'); } };
  render(<App content={content} api={api} />);
  await user.type(screen.getByLabelText('Семейный код'), 'GOOD');
  await user.click(screen.getByRole('button', { name: 'Войти' }));
  expect(await screen.findByText('Кто занимается?')).toBeInTheDocument();
  expect(getFamilyCode()).toBe('GOOD');
});

test('picking a profile syncs: progress from another device shows up, local progress goes up', async () => {
  setFamilyCode('GOOD');
  const s = server([{
    id: 'r1', profileId: 'katherine', itemId: 'w-thalassa', exercise: 'choose-ru', result: 'known',
    at: new Date().toISOString(), deviceId: 'her-phone',
  }]);
  const user = userEvent.setup();
  render(<App content={content} api={s.api} />);
  await user.click(screen.getByRole('button', { name: 'Кэтрин' }));
  expect(await screen.findByLabelText('Новых: 2')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /^Начать/ }));
  await user.type(await screen.findByRole('textbox'), 'λάθος');
  await user.click(screen.getByRole('button', { name: 'Проверить' }));
  await user.click(screen.getByRole('button', { name: 'Закончить' }));
  await waitFor(() => expect(s.pushed).toHaveLength(1));
  expect(await getPending('katherine')).toEqual([]);
});

test('a code rejected during sync sends the user back to the code screen', async () => {
  setFamilyCode('OLD');
  const user = userEvent.setup();
  render(<App content={content} api={server().api} />);
  await user.click(screen.getByRole('button', { name: 'Семён' }));
  expect(await screen.findByLabelText('Семейный код')).toBeInTheDocument();
  expect(getFamilyCode()).toBeNull();
});

test('complaints go to the server with the sync; if the server cannot take them yet, they wait', async () => {
  const { api, pushed } = server();
  const got: Report[] = [];
  let up = false;
  const withReports: SyncApi = { ...api, report: async (_c, rs) => { if (!up) throw new SyncError('network'); got.push(...rs); } };
  await addReport({ profileId: 'semyon', itemId: 'w-thalassa', where: 'list', reasons: ['other'], comment: 'x', context: 'c' });
  await syncProfile(withReports, 'GOOD', 'semyon');
  expect(got).toHaveLength(0);
  expect(await getUnsentReports('semyon')).toHaveLength(1);
  up = true;
  await syncProfile(withReports, 'GOOD', 'semyon');
  expect(got.map((r) => r.comment)).toEqual(['x']);
  expect(await getUnsentReports('semyon')).toHaveLength(0);
  expect(pushed).toHaveLength(0);
});
