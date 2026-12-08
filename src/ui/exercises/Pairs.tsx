import { useMemo, useState } from 'react';
import { speak } from '../../audio/speak';
import { shuffle } from '../../session/exercises';
import type { ExerciseProps } from '../types';

export function Pairs({ exercise, onDone, hasVoice = false }: ExerciseProps<'pairs'>) {
  const { items } = exercise;
  const right = useMemo(() => shuffle(items, Math.random), [items]);
  const [selected, setSelected] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [missed, setMissed] = useState<string[]>([]);
  const [flash, setFlash] = useState<string | null>(null);

  const pickRight = (id: string) => {
    if (!selected) return;
    if (id === selected) {
      const next = [...matched, id];
      setMatched(next);
      setSelected(null);
      if (next.length === items.length) {
        onDone(items.map((w) => ({ itemId: w.id, result: missed.includes(w.id) ? 'almost' : 'correct' })));
      }
    } else {
      setMissed((m) => [...new Set([...m, selected, id])]);
      setFlash(id);
      setTimeout(() => setFlash(null), 400);
      setSelected(null);
    }
  };

  return (
    <div className="card">
      <p className="label">Найди пары</p>
      <div className="pairs">
        <div className="col">
          {items.map((w) => (
            <button
              key={w.id}
              className={`option greek ${selected === w.id ? 'selected' : ''} ${matched.includes(w.id) ? 'done' : ''}`}
              disabled={matched.includes(w.id)}
              onClick={() => { setSelected(w.id); if (hasVoice) speak(w.el); }}
            >
              {w.el}
            </button>
          ))}
        </div>
        <div className="col">
          {right.map((w) => (
            <button
              key={w.id}
              className={`option ${matched.includes(w.id) ? 'done' : ''} ${flash === w.id ? 'bad' : ''}`}
              disabled={matched.includes(w.id)}
              onClick={() => pickRight(w.id)}
            >
              {w.ru[0]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
