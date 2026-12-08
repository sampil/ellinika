import { validate } from '../../scripts/validate';
import words from '../../content/items/words.json';
import phrases from '../../content/items/phrases.json';
import lessons from '../../content/lessons.json';
import lock from '../../content/ids.lock.json';

describe('real content', () => {
  it('passes validation against the id lock', () => {
    expect(validate({ words, phrases, lessons, lock } as never)).toEqual([]);
  });
  it('has at least 100 words', () => {
    expect(words.length).toBeGreaterThanOrEqual(100);
  });
  it('every lesson has at least one item', () => {
    const used = new Set([...words, ...phrases].map((i) => i.lesson));
    for (const l of lessons) expect(used.has(l.id), l.id).toBe(true);
  });
});
