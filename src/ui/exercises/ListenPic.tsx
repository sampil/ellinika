import { useEffect, useState } from 'react';
import { speak } from '../../audio/speak';
import { Picture } from '../Picture';
import { SpeakButton } from '../SpeakButton';
import type { ExerciseProps } from '../types';

/** Hear a Greek word, tap its picture. */
export function ListenPic({ exercise, onDone }: ExerciseProps<'listen-pic'>) {
  const { item, options } = exercise;
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    speak(item.el);
  }, [item.el]);
  const choose = (id: string) => {
    if (picked) return;
    setPicked(id);
    onDone([{ itemId: item.id, result: id === item.id ? 'correct' : 'wrong' }]);
  };
  const stateOf = (id: string) =>
    !picked ? '' : `${id === picked ? 'picked' : ''} ${id === item.id ? 'right' : id === picked ? 'wrong' : ''}`;
  return (
    <div className="card">
      <p className="label">Найди картинку к тому, что слышишь</p>
      <SpeakButton text={item.el} big />
      <div className="pic-options">
        {options.map((o, i) => (
          <button key={o.id} className={`option pic-option ${stateOf(o.id)}`} aria-label={`Картинка ${i + 1}`} aria-disabled={!!picked} onClick={() => choose(o.id)}>
            <Picture item={o} small />
          </button>
        ))}
      </div>
    </div>
  );
}
