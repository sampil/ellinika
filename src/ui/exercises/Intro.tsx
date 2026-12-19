import { useEffect } from 'react';
import { speak } from '../../audio/speak';
import { elWithArticle, ruOf } from '../display';
import { SpeakButton } from '../SpeakButton';
import type { ExerciseProps } from '../types';
import { Picture } from '../Picture';

export function Intro({ exercise, onDone, hasVoice }: ExerciseProps<'intro'> & { hasVoice: boolean }) {
  const { item } = exercise;
  useEffect(() => {
    if (hasVoice) speak(item.el);
  }, [item.el, hasVoice]);
  return (
    <div className="card intro">
      <p className="label">Новое {item.type === 'word' ? 'слово' : 'выражение'}</p>
      <Picture item={item} />
      <h2 className="greek">
        {elWithArticle(item)} {hasVoice && <SpeakButton text={item.el} />}
      </h2>
      <p className="translation">{ruOf(item)}</p>
      {item.hint && <p className="hint">💡 {item.hint}</p>}
      {item.type === 'word' && item.example && (
        <p className="example">
          <span className="greek">{item.example.el}</span> — {item.example.ru}
        </p>
      )}
      <button className="primary" onClick={() => onDone([{ itemId: item.id, result: 'intro' }])}>
        Понятно!
      </button>
    </div>
  );
}
