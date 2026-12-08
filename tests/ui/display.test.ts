import { ruOf } from '../../src/ui/display';
import { word } from '../fixtures';

test('translations are joined with a comma', () => {
  expect(ruOf(word('w-a', 'α', 'море', { ru: ['море', 'морской'] }))).toBe('море, морской');
});

test('translations that end in ! or ? are joined with a slash, not «!,»', () => {
  expect(ruOf(word('w-t', 'τέλεια', 'x', { ru: ['отлично!', 'супер!'] }))).toBe('отлично! / супер!');
});
