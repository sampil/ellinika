import { useState } from 'react';
import { lettersOf } from '../../session/exercises';
import { checkAnswer } from '../../text/greek';
import { ruOf } from '../display';
import type { ExerciseProps } from '../types';
import { Picture } from '../Picture';

export function FillLetters({ exercise, onDone }: ExerciseProps<'fill-letters'>) {
  const { item, gaps, bank } = exercise;
  const letters = lettersOf(item.el);
  // filled[k] — index in bank put into gap k
  const [filled, setFilled] = useState<(number | null)[]>(() => gaps.map(() => null));
  const put = (b: number) => {
    const k = filled.indexOf(null);
    if (k < 0) return;
    setFilled(filled.map((f, i) => (i === k ? b : f)));
  };
  const takeBack = (k: number) => setFilled(filled.map((f, i) => (i === k ? null : f)));
  const done = filled.every((f) => f !== null);
  const check = () => {
    const word = letters.map((c, i) => {
      const k = gaps.indexOf(i);
      return k < 0 ? c : bank[filled[k]!];
    });
    const typed = word.join('');
    onDone([{ itemId: item.id, ...checkAnswer(typed, item.el, { typos: false }), typed }]);
  };
  return (
    <div className="card">
      <p className="label">Вставь пропущенные буквы</p>
      <Picture item={item} />
      <h2>{ruOf(item)}</h2>
      <div className="letters-word greek" aria-label="Слово с пропусками">
        {letters.map((c, i) => {
          const k = gaps.indexOf(i);
          if (k < 0) return <span key={i} className="letter">{c}</span>;
          const b = filled[k];
          return b === null ? (
            <span key={i} className="letter gap">_</span>
          ) : (
            <button key={i} className="letter gap filled" aria-label={`Убрать ${bank[b]}`} onClick={() => takeBack(k)}>
              {bank[b]}
            </button>
          );
        })}
      </div>
      <div className="tiles greek">
        {bank.map((l, b) =>
          filled.includes(b) ? (
            <span key={b} className="tile letter-tile ghost">{l}</span>
          ) : (
            <button key={b} className="tile letter-tile" onClick={() => put(b)}>
              {l}
            </button>
          ),
        )}
      </div>
      <button className="primary" disabled={!done} onClick={check}>
        Проверить
      </button>
    </div>
  );
}
