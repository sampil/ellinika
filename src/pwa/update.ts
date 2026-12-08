/**
 * «Обновить приложение»: an open tab (or the home-screen app) only learns about a new
 * deploy when the browser checks the service worker, usually on a fresh start. This asks
 * right now; the new worker takes over at once (skipWaiting + clientsClaim in the build),
 * then the page reloads into the new version.
 */
export type UpdateResult = 'updated' | 'latest' | 'offline';

interface SwLike {
  getRegistration(): Promise<{ installing: unknown; waiting: unknown; update(): Promise<unknown> } | undefined>;
  addEventListener(type: 'controllerchange', listener: () => void): void;
}

interface Env {
  sw?: SwLike;
  reload: () => void;
}

const browser = (): Env => ({
  sw: 'serviceWorker' in navigator ? (navigator.serviceWorker as unknown as SwLike) : undefined,
  reload: () => location.reload(),
});

export async function checkForUpdate(env: Env = browser()): Promise<UpdateResult> {
  const reg = env.sw && (await env.sw.getRegistration());
  if (!env.sw || !reg) {
    env.reload();
    return 'updated';
  }
  try {
    await reg.update();
  } catch {
    return 'offline';
  }
  if (!reg.installing && !reg.waiting) return 'latest';
  // wait for the new version to take over, but never hang on it
  await new Promise<void>((done) => {
    env.sw!.addEventListener('controllerchange', () => done());
    setTimeout(done, 8000);
  });
  env.reload();
  return 'updated';
}
