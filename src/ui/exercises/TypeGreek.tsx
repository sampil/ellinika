import { useState } from 'react';
import { checkTyped } from '../../text/greek';
import { elWithArticle, ruOf } from '../display';
import type { ExerciseProps } from '../types';
import { Picture } from '../Picture';

const RANK = { wrong: 0, almost: 1, correct: 2 } as const;

export function TypeGreek({ exercise, onDone }: ExerciseProps<'type-el'>) {
  const { item } = exercise;
  const [value, setValue] = useState('');
  const check = () => {
    // a synonym fits the Russian prompt as well (καμιά φορά / μερικές φορές — «иногда»)
    const results = [item.el, elWithArticle(item), ...(exercise.accept ?? [])].map((t) => checkTyped(value, t));
    onDone([{ itemId: item.id, result: results.reduce((x, y) => (RANK[y] > RANK[x] ? y : x)) }]);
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
