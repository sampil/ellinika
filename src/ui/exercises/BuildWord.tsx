import { useState } from 'react';
import { checkTyped } from '../../text/greek';
import { ruOf } from '../display';
import type { ExerciseProps } from '../types';
import { Picture } from '../Picture';

export function BuildWord({ exercise, onDone }: ExerciseProps<'build-word'>) {
  const { item, letters } = exercise;
  const [picked, setPicked] = useState<number[]>([]);
  const check = () => {
    onDone([{ itemId: item.id, result: checkTyped(picked.map((i) => letters[i]).join(''), item.el) }]);
  };
  return (
    <div className="card">
      <p className="label">Собери слово из букв</p>
      <Picture item={item} />
      <h2>{ruOf(item)}</h2>
      <div className="answer-line letters-word greek" aria-label="Ответ">
        {picked.map((i) => (
          <button key={i} className="tile letter-tile" aria-label={`Убрать ${letters[i]}`} onClick={() => setPicked(picked.filter((p) => p !== i))}>
            {letters[i]}
          </button>
        ))}
      </div>
      <div className="tiles greek">
        {letters.map((l, i) =>
          picked.includes(i) ? (
            <span key={i} className="tile letter-tile ghost">{l}</span>
          ) : (
            <button key={i} className="tile letter-tile" onClick={() => setPicked([...picked, i])}>
              {l}
            </button>
          ),
        )}
      </div>
      <button className="primary" disabled={picked.length === 0} onClick={check}>
        Проверить
      </button>
    </div>
  );
}
