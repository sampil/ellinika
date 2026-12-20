/**
 * «Обновить приложение». The home-screen app on iPhone does not reliably notice a new deploy
 * through the service worker (the new worker can take over before we look, or not be checked
 * at all), so the button asks the site itself: every build writes its id to version.json and
 * into the bundle. A different id means a new version: the old service worker and its offline
 * cache are dropped (progress lives in IndexedDB and localStorage, which stay), and the app
 * reloads from the network at a fresh address, past any HTTP cache.
 */
export type UpdateResult = 'updated' | 'latest' | 'offline';

/** This build's id: its build time (ISO), or «dev» when running the dev server. */
export const BUILD_ID: string = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev';

export interface UpdateEnv {
  current: string;
  /** The id of the build now on the site; null when offline. */
  fetchLatest: () => Promise<string | null>;
  /** Drop the old service worker and offline cache, then load the given version. */
  hardReload: (id: string) => Promise<void>;
}

const base = (): string => import.meta.env.BASE_URL;

async function fetchLatest(): Promise<string | null> {
  try {
    const res = await fetch(`${base()}version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const v = (await res.json()) as { id?: unknown };
    return typeof v.id === 'string' ? v.id : null;
  } catch {
    return null;
  }
}

async function hardReload(id: string): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } finally {
    location.replace(`${location.origin}${base()}?v=${encodeURIComponent(id)}`);
  }
}

const browser = (): UpdateEnv => ({ current: BUILD_ID, fetchLatest, hardReload });

export async function checkForUpdate(env: UpdateEnv = browser()): Promise<UpdateResult> {
  const latest = await env.fetchLatest();
  if (latest === null) return 'offline';
  if (latest === env.current) return 'latest';
  await env.hardReload(latest);
  return 'updated';
}

/** After a hard reload the address carries ?v=…; tidy it away. */
export function tidyAddress(): void {
  const url = new URL(location.href);
  if (!url.searchParams.has('v')) return;
  url.searchParams.delete('v');
  history.replaceState(history.state, '', url.pathname + url.search + url.hash);
}

/** «20.12, 10:43» for a build id; empty for the dev server. */
export function buildLabel(id: string = BUILD_ID): string {
  const d = new Date(id);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}, ${p(d.getHours())}:${p(d.getMinutes())}`;
}
