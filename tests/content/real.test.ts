import { validate } from '../../scripts/validate';
import words from '../../content/items/words.json';
import phrases from '../../content/items/phrases.json';
import lessons from '../../content/lessons.json';
import lock from '../../content/ids.lock.json';
import topics from '../../content/topics.json';

describe('real content', () => {
  it('every topic has at least 3 items to practise', () => {
    for (const t of topics as { id: string; tags?: string[]; pos?: string[] }[]) {
      const n = [...words, ...phrases].filter((i) =>
        i.tags.some((g) => t.tags?.includes(g)) || ('pos' in i && t.pos?.includes(i.pos as string))).length;
      expect(n, t.id).toBeGreaterThanOrEqual(3);
    }
  });
  it('passes validation against the id lock', () => {
    expect(validate({ words, phrases, lessons, lock, topics } as never)).toEqual([]);
  });
  it('every word has a short usage example in Greek with a Russian translation', () => {
    for (const w of words as { id: string; retired?: boolean; example?: { el: string; ru: string } }[]) {
      if (w.retired) continue;
      expect(w.example?.el, w.id).toMatch(/[α-ωά-ώ]/i);
      expect(w.example?.ru, w.id).toMatch(/[а-яё]/i);
    }
  });
  it('has at least 100 words', () => {
    expect(words.length).toBeGreaterThanOrEqual(100);
  });
  it('every lesson has at least one item', () => {
    const used = new Set([...words, ...phrases].map((i) => i.lesson));
    for (const l of lessons) expect(used.has(l.id), l.id).toBe(true);
  });
});
