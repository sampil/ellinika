import { checkAnswer, checkTyped, normalize, spellingDiff, stripTonos } from '../../src/text/greek';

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

describe('spelling slips: remembered the word, wrote it a little wrong', () => {
  const slip = (a: string, b: string) => checkAnswer(a, b);
  it('same sound, other letters (ι/η/υ/ει/οι, ο/ω, ε/αι, doubles) is almost, a spelling slip', () => {
    expect(slip('μαθένω', 'μαθαίνω')).toEqual({ result: 'almost', slip: 'spelling' });
    expect(slip('ψωμί', 'ψωμή')).toEqual({ result: 'almost', slip: 'spelling' });
    expect(slip('θαλασα', 'θάλασσα')).toEqual({ result: 'almost', slip: 'spelling' });
    expect(slip('ποιο', 'πιο')).toEqual({ result: 'almost', slip: 'spelling' });
    expect(slip('καλιμέρα', 'καλημέρα')).toEqual({ result: 'almost', slip: 'spelling' });
  });
  it('one wrong letter inside a long word is a slip; at the end, where the form is, it is not', () => {
    expect(slip('παράθιρο', 'παράθυρο').slip).toBe('spelling');
    expect(slip('παράθυρπ', 'παράθυρο').result).toBe('wrong');
    expect(slip('παράρθυρο', 'παράθυρο').slip).toBe('spelling');
    expect(slip('παράυθρο', 'παράθυρο').slip).toBe('spelling');
  });
  it('a different form or another short word is still wrong', () => {
    expect(slip('είναι', 'είμαι').result).toBe('wrong');
    expect(slip('με', 'σε').result).toBe('wrong');
    expect(slip('μαθαίνει', 'μαθαίνω').result).toBe('wrong');
  });
  it('only the stress is a tonos slip', () => {
    expect(slip('θαλασσα', 'θάλασσα')).toEqual({ result: 'almost', slip: 'tonos' });
  });
  it('the diff marks the letters written otherwise', () => {
    const d = spellingDiff('μαθένω', 'μαθαίνω');
    expect(d.filter((r) => r.wrong).map((r) => r.text).join('|')).toBe('αί');
    expect(d.map((r) => r.text).join('')).toBe('μαθαίνω');
    expect(spellingDiff('θαλασα', 'θάλασσα').filter((r) => r.wrong)).toHaveLength(1);
  });
});
