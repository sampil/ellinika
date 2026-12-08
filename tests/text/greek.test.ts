import { checkTyped, normalize, stripTonos } from '../../src/text/greek';

test('exact match is correct', () => {
  expect(checkTyped('θάλασσα', 'θάλασσα')).toBe('correct');
});
test('case and surrounding spaces are ignored', () => {
  expect(checkTyped('  Θάλασσα ', 'θάλασσα')).toBe('correct');
});
test('missing tonos is almost', () => {
  expect(checkTyped('θαλασσα', 'θάλασσα')).toBe('almost');
});
test('medial sigma at the end plus missing tonos is almost', () => {
  expect(checkTyped('αυτοσ', 'αυτός')).toBe('almost');
});
test('final sigma typed as σ with tonos is correct', () => {
  expect(checkTyped('αυτόσ', 'αυτός')).toBe('correct');
});
test('trailing punctuation is ignored', () => {
  expect(checkTyped('καλημέρα!', 'Καλημέρα')).toBe('correct');
  expect(checkTyped('Τι κάνεις', 'Τι κάνεις;')).toBe('correct');
});
test('latin lookalike letters count as greek', () => {
  expect(checkTyped('kαλά', 'καλά')).toBe('correct');
});
test('double spaces are collapsed', () => {
  expect(checkTyped('γεια  σου', 'Γεια σου')).toBe('correct');
});
test('cyrillic or wrong letters are wrong', () => {
  expect(checkTyped('θάλαса', 'θάλασσα')).toBe('wrong');
});
test('empty input is wrong', () => {
  expect(checkTyped('', 'θάλασσα')).toBe('wrong');
});
test('normalize and stripTonos', () => {
  expect(normalize(' Αυτός. ')).toBe('αυτόσ');
  expect(stripTonos('ϊΐάέ')).toBe('ιιαε');
});
