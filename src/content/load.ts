import wordsJson from '../../content/items/words.json';
import phrasesJson from '../../content/items/phrases.json';
import lessonsJson from '../../content/lessons.json';
import topicsJson from '../../content/topics.json';
import type { Item, Lesson, Topic } from './types';

export function loadContent(): { items: Item[]; lessons: Lesson[]; topics: Topic[] } {
  const lessons = lessonsJson as Lesson[];
  const order = new Map(lessons.map((l, i) => [l.id, i]));
  const all = [...(wordsJson as Item[]), ...(phrasesJson as Item[])];
  const items = all
    .map((item, i) => ({ item, i }))
    .sort((a, b) => (order.get(a.item.lesson) ?? 1e9) - (order.get(b.item.lesson) ?? 1e9) || a.i - b.i)
    .map((x) => x.item);
  return { items, lessons, topics: topicsJson as Topic[] };
}
