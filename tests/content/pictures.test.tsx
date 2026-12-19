import { render } from '@testing-library/react';
import { loadContent } from '../../src/content/load';
import { Picture } from '../../src/ui/Picture';
import fluent from '../../src/ui/fluent-emoji.json';

const { items } = loadContent();

test('every own picture in the notebook is drawn', () => {
  for (const item of items.filter((i) => i.pic && !i.retired)) {
    const { container, unmount } = render(<Picture item={item} />);
    expect(container.querySelector('svg, .scheme-num'), `${item.id} ${item.pic}`).not.toBeNull();
    unmount();
  }
});

test('every emoji of a word has its 3D picture, except flags and families', () => {
  const code = (g: string) => [...g].filter((c) => c !== '\uFE0F').map((c) => c.codePointAt(0)!.toString(16)).join('-');
  const missing = items
    .filter((i) => i.type === 'word' && i.emoji && !i.retired && !(fluent as string[]).includes(code(i.emoji)))
    .map((i) => (i.type === 'word' ? i.emoji : ''));
  expect(missing.every((g) => /\p{Regional_Indicator}|👪|👨‍👩/u.test(g!))).toBe(true);
});
