import { buildSession } from '../../src/session/session';
import { itemsOfTopic, recentItems, topicProgress } from '../../src/session/topics';
import { computeStates } from '../../src/srs/srs';
import { event, POOL, seeded, word } from '../fixtures';
import type { Lesson } from '../../src/content/types';

const now = new Date('2026-12-08T12:00:00');

test('a topic takes items with any of its tags or parts of speech, skipping retired ones', () => {
  const items = [
    word('w-a', 'α', 'а', { tags: ['числа'] }),
    word('w-b', 'β', 'б', { pos: 'verb' }),
    word('w-c', 'γ', 'в', { pos: 'verb', retired: true }),
    word('w-d', 'δ', 'г'),
  ];
  expect(itemsOfTopic({ id: 't', title: 'T', emoji: '', tags: ['числа'], pos: ['verb'] }, items).map((i) => i.id)).toEqual(['w-a', 'w-b']);
});

test('recently added: lessons added in the last 14 days before the newest one', () => {
  const lessons: Lesson[] = [
    { id: 'L01', title: '', added: '2026-10-01', pages: [] },
    { id: 'L02', title: '', added: '2026-12-01', pages: [] },
    { id: 'L03', title: '', added: '2026-12-10', pages: [] },
  ];
  const items = ['L01', 'L02', 'L03'].map((l, i) => word(`w-${i}`, `λ${i}`, `x${i}`, { lesson: l }));
  expect(recentItems(items, lessons).map((i) => i.lesson)).toEqual(['L02', 'L03']);
});

test('topic progress counts met and learned items', () => {
  const items = [word('w-a', 'α', 'а'), word('w-b', 'β', 'б'), word('w-c', 'γ', 'в')];
  const states = computeStates([event('w-a', 'known', '2026-12-08T10:00:00Z'), event('w-b', 'intro', '2026-12-08T10:00:00Z')]);
  expect(topicProgress(items, states)).toEqual({ total: 3, seen: 2, learned: 1 });
});

test('a topic session stays inside the topic but takes options from the whole notebook', () => {
  const topic = [POOL[0], POOL[1]];
  const s = buildSession({ items: topic, pool: POOL, states: new Map(), events: [], now, hasVoice: false, rng: seeded(1) });
  expect(s).toHaveLength(2);
  for (const e of s) {
    expect('item' in e && topic.includes(e.item)).toBe(true);
    if (e.kind === 'choose-ru' || e.kind === 'choose-el') expect(e.options).toHaveLength(4);
    else expect.fail(`expected a choice exercise, got ${e.kind}`);
  }
});
