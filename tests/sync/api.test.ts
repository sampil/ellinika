import { createApi, SyncError } from '../../src/sync/api';

type Call = { url: string; init: RequestInit };
function fakeFetch(respond: (url: string, body: any) => { status: number; json: unknown }) {
  const calls: Call[] = [];
  const fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const r = respond(url, JSON.parse(String(init.body)));
    return new Response(JSON.stringify(r.json), { status: r.status, headers: { 'Content-Type': 'application/json' } });
  }) as unknown as typeof globalThis.fetch;
  return { fetch, calls };
}

const base = { url: 'https://x.supabase.co', key: 'anon-key' };

test('calls the RPC endpoint with the anon key and named params', async () => {
  const f = fakeFetch(() => ({ status: 200, json: true }));
  const api = createApi({ ...base, fetch: f.fetch });
  expect(await api.checkCode('ABC')).toBe(true);
  expect(f.calls[0].url).toBe('https://x.supabase.co/rest/v1/rpc/check_code');
  const h = new Headers(f.calls[0].init.headers);
  expect(h.get('apikey')).toBe('anon-key');
  expect(h.get('Authorization')).toBe('Bearer anon-key');
  expect(JSON.parse(String(f.calls[0].init.body))).toEqual({ p_code: 'ABC' });
});

test('checkCode false for a wrong code', async () => {
  const api = createApi({ ...base, fetch: fakeFetch(() => ({ status: 200, json: false })).fetch });
  expect(await api.checkCode('nope')).toBe(false);
});

test('push sends events; pull returns events and cursor', async () => {
  const f = fakeFetch((url) => url.endsWith('push_events')
    ? { status: 200, json: 1 }
    : { status: 200, json: { events: [{ id: 'e1' }], cursor: '2026-12-08T10:00:00.000Z' } });
  const api = createApi({ ...base, fetch: f.fetch });
  await api.push('C', [{ id: 'e1' } as never]);
  expect(JSON.parse(String(f.calls[0].init.body))).toEqual({ p_code: 'C', p_events: [{ id: 'e1' }] });
  const r = await api.pull('C', 'semyon', null);
  expect(JSON.parse(String(f.calls[1].init.body))).toEqual({ p_code: 'C', p_profile: 'semyon', p_since: null });
  expect(r).toEqual({ events: [{ id: 'e1' }], cursor: '2026-12-08T10:00:00.000Z' });
});

test('server rejecting the code is a bad-code SyncError', async () => {
  const api = createApi({ ...base, fetch: fakeFetch(() => ({ status: 403, json: { code: '28000', message: 'bad family code' } })).fetch });
  await expect(api.push('x', [])).rejects.toEqual(new SyncError('bad-code'));
});

test('network failure and other errors are network SyncErrors', async () => {
  const down = createApi({ ...base, fetch: (async () => { throw new TypeError('Failed to fetch'); }) as never });
  await expect(down.checkCode('x')).rejects.toEqual(new SyncError('network'));
  const paused = createApi({ ...base, fetch: fakeFetch(() => ({ status: 540, json: {} })).fetch });
  await expect(paused.pull('x', 'semyon', null)).rejects.toEqual(new SyncError('network'));
});
