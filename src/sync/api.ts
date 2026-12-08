import type { ProfileId } from '../profiles/profiles';
import type { ReviewEvent } from '../progress/store';

export class SyncError extends Error {
  constructor(public readonly kind: 'bad-code' | 'network') {
    super(kind);
    this.name = 'SyncError';
  }
}

export interface SyncApi {
  checkCode(code: string): Promise<boolean>;
  push(code: string, events: ReviewEvent[]): Promise<void>;
  pull(code: string, profileId: ProfileId, since: string | null): Promise<{ events: ReviewEvent[]; cursor: string | null }>;
}

export function createApi(opts: { url: string; key: string; fetch?: typeof fetch }): SyncApi {
  const doFetch = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));

  async function rpc<T>(name: string, params: Record<string, unknown>): Promise<T> {
    let res: Response;
    try {
      res = await doFetch(`${opts.url}/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers: { apikey: opts.key, Authorization: `Bearer ${opts.key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
    } catch {
      throw new SyncError('network');
    }
    const body = await res.json().catch(() => null);
    if (!res.ok) throw new SyncError(body?.code === '28000' ? 'bad-code' : 'network');
    return body as T;
  }

  return {
    checkCode: (code) => rpc<boolean>('check_code', { p_code: code }),
    push: async (code, events) => { await rpc<number>('push_events', { p_code: code, p_events: events }); },
    pull: (code, profileId, since) => rpc('pull_events', { p_code: code, p_profile: profileId, p_since: since }),
  };
}
