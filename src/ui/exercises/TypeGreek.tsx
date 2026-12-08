import { useState } from 'react';
import { checkTyped } from '../../text/greek';
import { elWithArticle, ruOf } from '../display';
import type { ExerciseProps } from '../types';

const RANK = { wrong: 0, almost: 1, correct: 2 } as const;

export function TypeGreek({ exercise, onDone }: ExerciseProps<'type-el'>) {
  const { item } = exercise;
  const [value, setValue] = useState('');
  const check = () => {
    const a = checkTyped(value, item.el);
    const b = checkTyped(value, elWithArticle(item));
    onDone([{ itemId: item.id, result: RANK[a] >= RANK[b] ? a : b }]);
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
      {item.emoji && <div className="emoji">{item.emoji}</div>}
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
