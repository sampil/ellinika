import type { Item } from '../content/types';
import { normalize } from '../text/greek';

/**
 * Guards against ambiguous tasks: two answers that would both be right.
 * Meanings are the Russian translations split on «/»; a note in brackets is part of the
 * meaning («они (м. р.)» ≠ «они (ж. р.)»), but a bare meaning matches a noted one
 * («жить» ~ «жить (где-то)»).
 */

/** Words of a meaning; «?» stays a word: «когда?» (πότε) is not «когда» (όταν). */
const words = (m: string) =>
  m.toLowerCase().replace(/ё/g, 'е').replace(/\?/g, ' ? ').replace(/[()!.,…:;«»"—]/g, ' ').split(/\s+/).filter(Boolean);
/** The note in brackets tells senses apart: «есть (кушать)», «они (ж. р.)». */
const note = (m: string) => words((m.match(/\((.*?)\)/) ?? ['', ''])[1]).join(' ');
const bare = (m: string) => words(m.replace(/\(.*?\)/g, ' '));

function meanings(item: Item): string[] {
  return item.ru.flatMap((r) => r.split('/')).map((m) => m.trim()).filter(Boolean);
}

const subset = (a: string[], b: string[]) => a.length > 0 && a.every((x) => b.includes(x));
const otherSense = (ma: string, mb: string) => note(ma) !== '' && note(mb) !== '' && note(ma) !== note(mb);

/** One meaning equals or lies inside another: such items must not be options for each other. */
export function closeMeaning(a: Item, b: Item): boolean {
  return meanings(a).some((ma) => meanings(b).some((mb) => {
    if (otherSense(ma, mb)) return false;
    const wa = bare(ma);
    const wb = bare(mb);
    return subset(wa, wb) || subset(wb, wa);
  }));
}

/** Greek of other items that answer the same Russian prompt — typing one of them is right too. */
export function acceptedAnswers(item: Item, pool: Item[]): string[] {
  const own = normalize(item.el);
  const out = new Set<string>();
  for (const p of pool) {
    if (p.id === item.id || p.retired || normalize(p.el) === own) continue;
    const same = meanings(item).some((ma) => meanings(p).some((mb) =>
      !otherSense(ma, mb) && bare(ma).length > 0 && bare(ma).join(' ') === bare(mb).join(' ')));
    if (same) out.add(p.el);
  }
  return [...out];
}

/** Rough Greek pronunciation: ι/η/υ/ει/οι sound the same, ο/ω too, αι = ε; stress counts (πότε ≠ ποτέ). */
function sound(el: string): string {
  return normalize(el).normalize('NFD').replace(/\u0308/g, '')
    .replace(/ου/g, 'u')
    .replace(/αυ/g, 'αv').replace(/ευ/g, 'εv')
    .replace(/ει|οι|υι/g, 'ι').replace(/αι/g, 'ε')
    .replace(/[ηυ]/g, 'ι').replace(/ω/g, 'ο')
    .replace(/(.)\1/g, '$1').normalize('NFC');
}

/** Same sound: an audio-only task cannot tell these apart (αυτή / αυτοί). */
export function soundsAlike(a: string, b: string): boolean {
  return sound(a) === sound(b);
}
