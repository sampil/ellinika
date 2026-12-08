import type { Item } from '../content/types';

/** Greek form with article for nouns: «η θάλασσα». */
export function elWithArticle(item: Item): string {
  return item.type === 'word' && item.article ? `${item.article} ${item.el}` : item.el;
}

export function ruOf(item: Item): string {
  // «отлично!, супер!» reads badly: exclamations and questions are joined with a slash
  return item.ru.join(item.ru.some((r) => /[!?]$/.test(r)) ? ' / ' : ', ');
}
