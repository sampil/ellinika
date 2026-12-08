const LATIN_LOOKALIKES: Record<string, string> = {
  a: 'α', b: 'β', e: 'ε', h: 'η', i: 'ι', k: 'κ', m: 'μ', n: 'ν',
  o: 'ο', p: 'ρ', t: 'τ', x: 'χ', y: 'υ', z: 'ζ',
};

/** Lowercase, trim, collapse spaces, ς→σ, latin lookalikes → greek, drop trailing punctuation. */
export function normalize(s: string): string {
  return s
    .normalize('NFC')
    .toLocaleLowerCase('el')
    .replace(/[.,!;?;·…]+\s*$/u, '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/ς/g, 'σ')
    .replace(/[a-z]/g, (c) => LATIN_LOOKALIKES[c] ?? c);
}

/** Remove tonos (U+0301) and dialytika (U+0308). */
export function stripTonos(s: string): string {
  return s.normalize('NFD').replace(/[́̈]/g, '').normalize('NFC');
}

export function checkTyped(input: string, expected: string): 'correct' | 'almost' | 'wrong' {
  const a = normalize(input);
  const b = normalize(expected);
  if (!a) return 'wrong';
  if (a === b) return 'correct';
  if (stripTonos(a) === stripTonos(b)) return 'almost';
  return 'wrong';
}
