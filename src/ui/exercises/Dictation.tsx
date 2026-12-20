import { useEffect, useState } from 'react';
import { speak } from '../../audio/speak';
import { bestAnswer } from '../../text/greek';
import { elWithArticle } from '../display';
import { SpeakButton } from '../SpeakButton';
import type { ExerciseProps } from '../types';

const PUNCT = /[.,!;;?…«»"“”:·—-]/g;
const bare = (s: string) => s.replace(PUNCT, ' ').replace(/\s+/g, ' ').trim();

/** Hear it, write it: punctuation does not count, a missing tonos is «почти». */
export function Dictation({ exercise, onDone }: ExerciseProps<'dictation'>) {
  const { item } = exercise;
  const [value, setValue] = useState('');
  useEffect(() => {
    speak(item.el);
  }, [item.el]);
  const check = () => {
    const r = bestAnswer(bare(value), [item.el, elWithArticle(item)].map(bare));
    onDone([{ itemId: item.id, ...r, typed: value }]);
  };
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); if (value.trim()) check(); }}>
      <p className="label">Диктант: напиши, что слышишь</p>
      <SpeakButton text={item.el} big />
      <input
        className="greek-input greek" lang="el" autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false}
        value={value} onChange={(e) => setValue(e.target.value)} aria-label="Что ты слышишь"
      />
      <button className="primary" type="submit" disabled={!value.trim()}>Проверить</button>
    </form>
  );
}
