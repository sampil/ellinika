import type { Item } from './types';

/** What the item's picture is: an own scheme («place:on») or an emoji; null when it has none. */
export function pictureKey(item: Item): string | null {
  if (item.pic) return `pic:${item.pic}`;
  if (item.type === 'word' && item.emoji) return `emoji:${item.emoji}`;
  return null;
}

/** The picture alone tells which word it is: it can be the question, with no Russian. */
export function hasExactPicture(item: Item): boolean {
  return item.type === 'word' && !!item.exact && pictureKey(item) !== null;
}
