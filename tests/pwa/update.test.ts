import { buildLabel, checkForUpdate, type UpdateEnv } from '../../src/pwa/update';

const env = (latest: string | null, current = 'A'): UpdateEnv & { hardReload: ReturnType<typeof vi.fn> } => ({
  current,
  fetchLatest: async () => latest,
  hardReload: vi.fn(async () => {}),
});

test('a newer build on the site: the app drops its offline copy and loads that build', async () => {
  const e = env('B');
  expect(await checkForUpdate(e)).toBe('updated');
  expect(e.hardReload).toHaveBeenCalledWith('B');
});

test('the same build: nothing to do', async () => {
  const e = env('A');
  expect(await checkForUpdate(e)).toBe('latest');
  expect(e.hardReload).not.toHaveBeenCalled();
});

test('no network: says so, keeps the offline copy', async () => {
  const e = env(null);
  expect(await checkForUpdate(e)).toBe('offline');
  expect(e.hardReload).not.toHaveBeenCalled();
});

test('the build time is shown as day and time; nothing for the dev server', () => {
  const label = buildLabel('2026-12-20T07:43:28.000Z');
  expect(label).toMatch(/^20\.12, \d\d:43$/);
  expect(buildLabel('dev')).toBe('');
});
