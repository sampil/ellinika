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
  tags: string[];
  lesson: string;
  retired?: boolean;
}

export type Item = Word | Phrase;

export interface Lesson {
  id: string;
  title: string;
  date?: string;
  pages: string[];
}
