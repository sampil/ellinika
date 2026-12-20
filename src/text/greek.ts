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

/** Spelling that sounds the same: ι/η/υ/ει/οι/υι, ο/ω, ε/αι, double consonants, γγ/γκ. */
export function sound(s: string): string {
  return stripTonos(s)
    .replace(/ου/g, 'U')
    .replace(/αυ/g, 'αβ').replace(/ευ/g, 'εβ')
    .replace(/(ει|οι|υι)/g, 'ι').replace(/[ηυ]/g, 'ι')
    .replace(/αι/g, 'ε').replace(/ω/g, 'ο')
    .replace(/γγ/g, 'γκ')
    .replace(/([βγδζθκλμνξπρστφχψ])\1/g, '$1');
}

/** One letter swapped, missed or added inside a long word (not at the very end, where the grammar is). */
function oneSlip(a: string, b: string): boolean {
  if (b.replace(/ /g, '').length < 6 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0;
  while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const restA = a.length - i - j;
  const restB = b.length - i - j;
  if (restA > 1 || restB > 1) {
    // two neighbouring letters swapped
    return a.length === b.length && restA === 2 && a[i] === b[i + 1] && a[i + 1] === b[i];
  }
  const lastWordEnd = b.length - 1;
  return i + Math.max(restA, restB) - 1 < lastWordEnd && b[i] !== ' ' && a[i] !== ' ';
}

export type Slip = 'tonos' | 'spelling';

/** Like checkTyped, and says why an answer is «almost»: only the stress, or only the spelling. */
export function checkAnswer(
  input: string, expected: string, { typos = true }: { typos?: boolean } = {},
): { result: 'correct' | 'almost' | 'wrong'; slip?: Slip } {
  const a = normalize(input);
  const b = normalize(expected);
  if (!a) return { result: 'wrong' };
  if (a === b) return { result: 'correct' };
  const sa = stripTonos(a);
  const sb = stripTonos(b);
  if (sa === sb) return { result: 'almost', slip: 'tonos' };
  if (sound(sa) === sound(sb) || (typos && oneSlip(sa, sb))) return { result: 'almost', slip: 'spelling' };
  return { result: 'wrong' };
}

/** The best verdict over several accepted spellings. */
export function bestAnswer(input: string, targets: string[]): { result: 'correct' | 'almost' | 'wrong'; slip?: Slip } {
  const rank = { wrong: 0, almost: 1, correct: 2 } as const;
  return targets.map((t) => checkAnswer(input, t)).reduce((x, y) => (rank[y.result] > rank[x.result] ? y : x));
}

export function checkTyped(input: string, expected: string): 'correct' | 'almost' | 'wrong' {
  return checkAnswer(input, expected).result;
}

const base = (c: string) => stripTonos(c.toLocaleLowerCase('el')).replace('ς', 'σ');

/**
 * The expected text split into runs, `wrong: true` where the typed answer differs
 * (letters missing or written otherwise), by a longest-common-subsequence alignment.
 */
export function spellingDiff(typed: string, expected: string): { text: string; wrong: boolean }[] {
  const t = [...normalize(typed)].map(base);
  const e = [...expected];
  const eb = e.map(base);
  const n = t.length;
  const m = e.length;
  const L = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--)
    for (let j = n - 1; j >= 0; j--) L[i][j] = eb[i] === t[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const marks: boolean[] = [];
  let i = 0;
  let j = 0;
  while (i < m) {
    if (j < n && eb[i] === t[j]) { marks.push(false); i++; j++; }
    else if (j < n && L[i][j + 1] > L[i + 1][j]) j++;
    else { marks.push(!/[\s.,!;;?…]/u.test(e[i])); i++; }
  }
  const out: { text: string; wrong: boolean }[] = [];
  e.forEach((c, k) => {
    const last = out[out.length - 1];
    if (last && last.wrong === marks[k]) last.text += c;
    else out.push({ text: c, wrong: marks[k] });
  });
  return out;
}
