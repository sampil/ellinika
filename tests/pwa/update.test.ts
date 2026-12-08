import { checkForUpdate } from '../../src/pwa/update';

function fakeSw(found: 'new' | 'none' | 'offline') {
  const listeners: (() => void)[] = [];
  const reg: { installing: object | null; waiting: object | null; update: () => Promise<void> } = {
    installing: null,
    waiting: null,
    update: async () => {
      if (found === 'offline') throw new Error('offline');
      if (found === 'new') {
        reg.installing = {};
        setTimeout(() => listeners.forEach((l) => l()), 5); // the new version takes over
      }
    },
  };
  return {
    getRegistration: async () => reg,
    addEventListener: (_: string, l: () => void) => listeners.push(l),
  };
}

test('a new version is installed and the page reloads into it', async () => {
  const reload = vi.fn();
  expect(await checkForUpdate({ sw: fakeSw('new'), reload })).toBe('updated');
  expect(reload).toHaveBeenCalledOnce();
});

test('nothing new: no reload', async () => {
  const reload = vi.fn();
  expect(await checkForUpdate({ sw: fakeSw('none'), reload })).toBe('latest');
  expect(reload).not.toHaveBeenCalled();
});

test('no network: says so, no reload', async () => {
  const reload = vi.fn();
  expect(await checkForUpdate({ sw: fakeSw('offline'), reload })).toBe('offline');
  expect(reload).not.toHaveBeenCalled();
});

test('without a service worker (dev) just reloads', async () => {
  const reload = vi.fn();
  expect(await checkForUpdate({ sw: undefined, reload })).toBe('updated');
  expect(reload).toHaveBeenCalledOnce();
});
