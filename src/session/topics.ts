import type { Item, Lesson, Topic } from '../content/types';
import type { ItemState } from '../srs/srs';

export const RECENT_DAYS = 14;

export const RECENT_TOPIC: Topic = { id: 'recent', title: 'Недавно добавленные', emoji: '🆕' };

export function itemsOfTopic(topic: Topic, items: Item[]): Item[] {
  return items.filter(
    (i) => !i.retired && (i.tags.some((t) => topic.tags?.includes(t)) || (i.type === 'word' && !!topic.pos?.includes(i.pos))),
  );
}

/** Items from lessons added within RECENT_DAYS of the newest lesson. */
export function recentItems(items: Item[], lessons: Lesson[]): Item[] {
  if (!lessons.length) return [];
  const newest = Math.max(...lessons.map((l) => Date.parse(l.added)));
  const recent = new Set(lessons.filter((l) => newest - Date.parse(l.added) <= RECENT_DAYS * 864e5).map((l) => l.id));
  return items.filter((i) => !i.retired && recent.has(i.lesson));
}

export function topicProgress(items: Item[], states: Map<string, ItemState>) {
  const levels = items.map((i) => states.get(i.id)?.level ?? 0);
  return { total: items.length, seen: levels.filter((l) => l >= 1).length, learned: levels.filter((l) => l >= 2).length };
}
