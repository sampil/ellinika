export type ProfileId = 'semyon' | 'katherine';

export const PROFILES: { id: ProfileId; name: string }[] = [
  { id: 'semyon', name: 'Семён' },
  { id: 'katherine', name: 'Кэтрин' },
];

const PROFILE_KEY = 'ellinika:profile';
const DEVICE_KEY = 'ellinika:device';

export function getCurrentProfile(): ProfileId | null {
  const v = localStorage.getItem(PROFILE_KEY);
  return PROFILES.some((p) => p.id === v) ? (v as ProfileId) : null;
}

export function setCurrentProfile(id: ProfileId | null): void {
  if (id) localStorage.setItem(PROFILE_KEY, id);
  else localStorage.removeItem(PROFILE_KEY);
}

export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}
