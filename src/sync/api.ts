import type { ProfileId } from '../profiles/profiles';
import type { ReviewEvent } from '../progress/store';
import type { Report } from '../reports/reports';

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
  /** Send complaints; optional, so a fake api in tests may leave it out. */
  report?(code: string, reports: Report[]): Promise<void>;
}

type Reply = { ok: true; [k: string]: unknown } | { ok: false; error: string };

/**
 * Client of the Google Apps Script web app (server/apps-script.gs).
 * A plain-text POST without custom headers: a «simple» request, so the browser sends no
 * CORS preflight, which Apps Script cannot answer.
 */
export function createApi(opts: { url: string; fetch?: typeof fetch }): SyncApi {
  const doFetch = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));

  async function call(body: Record<string, unknown>): Promise<Reply> {
    let res: Response;
    try {
      res = await doFetch(opts.url, { method: 'POST', body: JSON.stringify(body) });
    } catch {
      throw new SyncError('network');
    }
    const reply = res.ok ? ((await res.json().catch(() => null)) as Reply | null) : null;
    if (!reply || typeof reply.ok !== 'boolean') throw new SyncError('network');
    return reply;
  }

  async function must(body: Record<string, unknown>) {
    const r = await call(body);
    if (!r.ok) throw new SyncError(r.error === 'bad-code' ? 'bad-code' : 'network');
    return r;
  }

  return {
    async checkCode(code) {
      const r = await call({ action: 'check', code });
      if (!r.ok && r.error !== 'bad-code') throw new SyncError('network');
      return r.ok;
    },
    async push(code, events) {
      await must({ action: 'push', code, events });
    },
    async pull(code, profileId, since) {
      const r = await must({ action: 'pull', code, profileId, since });
      return { events: r.events as ReviewEvent[], cursor: (r.cursor as string) ?? null };
    },
    async report(code, reports) {
      await must({ action: 'report', code, reports });
    },
  };
}
