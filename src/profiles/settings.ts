const ALOUD_KEY = 'ellinika:aloud';

/** May the learner speak aloud now («Скажи вслух»)? On by default; kept per device. */
export function getAloud(): boolean {
  return localStorage.getItem(ALOUD_KEY) !== 'off';
}

export function setAloud(on: boolean): void {
  localStorage.setItem(ALOUD_KEY, on ? 'on' : 'off');
}
