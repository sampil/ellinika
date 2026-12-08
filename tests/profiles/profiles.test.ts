import { PROFILES, getCurrentProfile, setCurrentProfile, getDeviceId } from '../../src/profiles/profiles';

test('exactly two profiles', () => {
  expect(PROFILES).toEqual([
    { id: 'semyon', name: 'Семён' },
    { id: 'katherine', name: 'Кэтрин' },
  ]);
});

test('current profile round-trips and can be cleared', () => {
  expect(getCurrentProfile()).toBeNull();
  setCurrentProfile('katherine');
  expect(getCurrentProfile()).toBe('katherine');
  setCurrentProfile(null);
  expect(getCurrentProfile()).toBeNull();
});

test('garbage in storage is treated as no profile', () => {
  localStorage.setItem('ellinika:profile', 'mallory');
  expect(getCurrentProfile()).toBeNull();
});

test('device id is stable', () => {
  const a = getDeviceId();
  expect(a).toMatch(/.{8,}/);
  expect(getDeviceId()).toBe(a);
});
