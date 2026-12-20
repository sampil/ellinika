import { useState } from 'react';
import { bestAnswer, normalize, stripTonos } from '../../text/greek';
import { elWithArticle, ruOf } from '../display';
import type { ExerciseProps } from '../types';
import { Picture } from '../Picture';

export function TypeGreek({ exercise, onDone }: ExerciseProps<'type-el'>) {
  const { item } = exercise;
  const [value, setValue] = useState('');
  const check = () => {
    // a synonym fits the Russian prompt as well (καμιά φορά / μερικές φορές — «иногда»)
    const r = bestAnswer(value, [item.el, elWithArticle(item), ...(exercise.accept ?? [])]);
    // another word that only sounds the same (αυτοί for «она») is a wrong word, not a slip
    const bare = (s: string) => stripTonos(normalize(s));
    const other = (exercise.others ?? []).some((o) => bare(o) === bare(value));
    onDone([{ itemId: item.id, ...(other ? { result: 'wrong' as const } : r), typed: value }]);
  };
  return (
    <form
      className="card"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) check();
      }}
    >
      <p className="label">Напиши по-гречески</p>
      <Picture item={item} />
      <h2>{ruOf(item)}</h2>
      <input
        className="greek-input greek"
        lang="el"
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoFocus
      />
      <button className="primary" type="submit" disabled={!value.trim()}>
        Проверить
      </button>
    </form>
  );
}
