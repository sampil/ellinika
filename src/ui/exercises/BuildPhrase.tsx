import { useState } from 'react';
import { speak } from '../../audio/speak';
import { tilesOf } from '../../session/exercises';
import { checkTyped } from '../../text/greek';
import { ruOf } from '../display';
import type { ExerciseProps } from '../types';

export function BuildPhrase({ exercise, onDone, hasVoice = false }: ExerciseProps<'build-phrase'>) {
  const { item, tiles } = exercise;
  const [picked, setPicked] = useState<number[]>([]);
  const answer = picked.map((i) => tiles[i]).join(' ');
  const check = () => {
    const r = checkTyped(answer, tilesOf(item).join(' '));
    onDone([{ itemId: item.id, result: r === 'correct' ? 'correct' : 'wrong' }]);
  };
  return (
    <div className="card">
      <p className="label">Собери фразу</p>
      <h2>{ruOf(item)}</h2>
      <div className="answer-line greek" aria-label="Ответ">
        {picked.map((i) => (
          <button key={i} className="tile" onClick={() => setPicked(picked.filter((p) => p !== i))}>
            {tiles[i]}
          </button>
        ))}
      </div>
      <div className="tiles greek">
        {tiles.map((t, i) =>
          picked.includes(i) ? (
            <span key={i} className="tile ghost">{t}</span>
          ) : (
            <button key={i} className="tile" onClick={() => { setPicked([...picked, i]); if (hasVoice) speak(t); }}>
              {t}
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
