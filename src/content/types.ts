export type Article = 'ο' | 'η' | 'το' | 'οι' | 'τα';
export type Pos = 'noun' | 'verb' | 'adj' | 'adv' | 'pron' | 'other';

export interface Word {
  id: string;
  type: 'word';
  el: string;
  article?: Article;
  pos: Pos;
  ru: string[];
  emoji?: string;
  /** Own drawn picture (scheme), see src/ui/pictures: «place:on», «num:17», «color:#c33»… */
  pic?: string;
  /** The picture means exactly this word: it may be asked without the Russian. */
  exact?: boolean;
  /** Memory hook: a Russian word that sounds alike, or a short association. */
  hint?: string;
  /** Id of the opposite word («открытый» ↔ «закрытый»): the two are not introduced together. */
  opposite?: string;
  plural?: string;
  example?: { el: string; ru: string };
  tags: string[];
  lesson: string;
  retired?: boolean;
}

export interface Phrase {
  id: string;
  type: 'phrase';
  el: string;
  ru: string[];
  tiles?: string[];
  /** Own drawn picture, only when the whole phrase is about where things are. */
  pic?: string;
  hint?: string;
  tags: string[];
  lesson: string;
  retired?: boolean;
}

export type Item = Word | Phrase;

export interface Lesson {
  id: string;
  title: string;
  /** When the lesson was added to the app (YYYY-MM-DD) — for «Недавно добавленные». */
  added: string;
  date?: string;
  pages: string[];
}

/** A practice topic: items with any of the tags or any of the parts of speech. */
export interface Topic {
  id: string;
  title: string;
  emoji: string;
  tags?: string[];
  pos?: Pos[];
}
