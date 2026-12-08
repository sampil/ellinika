import { createApi, SyncError } from '../../src/sync/api';

type Call = { url: string; init: RequestInit };
function fakeFetch(respond: (body: any) => unknown, status = 200) {
  const calls: Call[] = [];
  const fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const r = respond(JSON.parse(String(init.body)));
    return new Response(typeof r === 'string' ? r : JSON.stringify(r), { status });
  }) as unknown as typeof globalThis.fetch;
  return { fetch, calls };
}

const URL = 'https://script.google.com/macros/s/abc/exec';

test('posts a plain-text JSON request without custom headers (no CORS preflight)', async () => {
  const f = fakeFetch(() => ({ ok: true }));
  const api = createApi({ url: URL, fetch: f.fetch });
  expect(await api.checkCode('ABC')).toBe(true);
  expect(f.calls[0].url).toBe(URL);
  expect(f.calls[0].init.method).toBe('POST');
  expect(f.calls[0].init.headers).toBeUndefined();
  expect(JSON.parse(String(f.calls[0].init.body))).toEqual({ action: 'check', code: 'ABC' });
});

test('checkCode is false when the server says bad-code', async () => {
  const api = createApi({ url: URL, fetch: fakeFetch(() => ({ ok: false, error: 'bad-code' })).fetch });
  expect(await api.checkCode('nope')).toBe(false);
});

test('push sends events; pull returns events and cursor', async () => {
  const f = fakeFetch((b) => (b.action === 'push' ? { ok: true, added: 1 } : { ok: true, events: [{ id: 'e1' }], cursor: '7' }));
  const api = createApi({ url: URL, fetch: f.fetch });
  await api.push('C', [{ id: 'e1' } as never]);
  expect(JSON.parse(String(f.calls[0].init.body))).toEqual({ action: 'push', code: 'C', events: [{ id: 'e1' }] });
  const r = await api.pull('C', 'semyon', null);
  expect(JSON.parse(String(f.calls[1].init.body))).toEqual({ action: 'pull', code: 'C', profileId: 'semyon', since: null });
  expect(r).toEqual({ events: [{ id: 'e1' }], cursor: '7' });
});

test('server rejecting the code on push or pull is a bad-code SyncError', async () => {
  const api = createApi({ url: URL, fetch: fakeFetch(() => ({ ok: false, error: 'bad-code' })).fetch });
  await expect(api.push('x', [])).rejects.toEqual(new SyncError('bad-code'));
  await expect(api.pull('x', 'semyon', null)).rejects.toEqual(new SyncError('bad-code'));
});

test('no network, an HTML error page or another server error are network SyncErrors', async () => {
  const down = createApi({ url: URL, fetch: (async () => { throw new TypeError('Failed to fetch'); }) as never });
  await expect(down.checkCode('x')).rejects.toEqual(new SyncError('network'));
  const html = createApi({ url: URL, fetch: fakeFetch(() => '<html>Sign in</html>').fetch });
  await expect(html.pull('x', 'semyon', null)).rejects.toEqual(new SyncError('network'));
  const busy = createApi({ url: URL, fetch: fakeFetch(() => ({ ok: false, error: 'busy' })).fetch });
  await expect(busy.push('x', [])).rejects.toEqual(new SyncError('network'));
  const http = createApi({ url: URL, fetch: fakeFetch(() => ({ ok: true }), 500).fetch });
  await expect(http.checkCode('x')).rejects.toEqual(new SyncError('network'));
});
