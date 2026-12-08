const CODE_KEY = 'ellinika:family-code';

export const normalizeCode = (s: string) => s.trim().toUpperCase().replace(/[\s\-‐-—]+/g, '');

export function getFamilyCode(): string | null {
  return localStorage.getItem(CODE_KEY);
}

export function setFamilyCode(code: string | null): void {
  if (code) localStorage.setItem(CODE_KEY, code);
  else localStorage.removeItem(CODE_KEY);
}
