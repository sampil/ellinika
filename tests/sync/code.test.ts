import { normalizeCode } from '../../src/sync/code';

test('the family code may be typed in any case, with spaces or dashes', () => {
  expect(normalizeCode(' abcd-ef23 gh45 ')).toBe('ABCDEF23GH45');
  expect(normalizeCode('ABCD–EF23—GH45')).toBe('ABCDEF23GH45');
});
