import { useState } from 'react';
import { speak } from '../../audio/speak';
import { wordsOf } from '../../session/exercises';
import { normalize } from '../../text/greek';
import { ruOf } from '../display';
import type { ExerciseProps } from '../types';

export function FillGap({ exercise, onDone, hasVoice = false }: ExerciseProps<'fill-gap'>) {
  const { item, phrase, gap, options } = exercise;
  const words = wordsOf(phrase);
  const answer = words[gap].core;
  const [picked, setPicked] = useState<number | null>(null);
  const isRight = (o: string) => normalize(o) === normalize(answer);
  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (hasVoice) speak(options[i]);
    onDone([{ itemId: item.id, result: isRight(options[i]) ? 'correct' : 'wrong' }]);
  };
  const stateOf = (i: number) =>
    picked === null ? '' : `${i === picked ? 'picked' : ''} ${isRight(options[i]) ? 'right' : i === picked ? 'wrong' : ''}`;
  return (
    <div className="card">
      <p className="label">Вставь пропущенное слово</p>
      <h2 className="greek sentence" aria-label="Фраза с пропуском">
        {words.map((w, i) => {
          if (i !== gap) return <span key={i}>{w.raw} </span>;
          const [pre, post] = w.raw.split(w.core);
          const fill = picked === null ? '_____' : answer;
          return (
            <span key={i}>
              {pre}<span className={`gap-word ${picked === null ? '' : 'filled'}`}>{fill}</span>{post}{' '}
            </span>
          );
        })}
      </h2>
      <p className="translation">{ruOf(phrase)}</p>
      <div className="options">
        {options.map((o, i) => (
          <button key={i} className={`option greek ${stateOf(i)}`} aria-disabled={picked !== null} onClick={() => choose(i)}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}
