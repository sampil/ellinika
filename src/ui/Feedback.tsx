import { useEffect } from 'react';
import { speak } from '../audio/speak';
import type { Exercise } from '../session/exercises';
import type { Result } from '../progress/store';
import { elWithArticle, ruOf } from './display';
import { SpeakButton } from './SpeakButton';

interface Props {
  exercise: Exercise;
  result: Result;
  hasVoice: boolean;
  onNext: () => void;
}

export function Feedback({ exercise, result, hasVoice, onNext }: Props) {
  const item = 'item' in exercise ? exercise.item : null;
  useEffect(() => {
    if (hasVoice && item) speak(item.el, { queue: true });
  }, [hasVoice, item]);
  const title = result === 'correct' || result === 'known' ? 'Верно!' : result === 'almost' ? 'Почти!' : 'Не совсем';
  return (
    <div className={`feedback ${result}`} role="status">
      <h3>{title}</h3>
      {item && (
        <p>
          {result === 'almost' && 'Ударение: '}
          {result === 'wrong' && 'Правильно: '}
          <span className="greek">{elWithArticle(item)}</span> — {ruOf(item)}{' '}
          {hasVoice && <SpeakButton text={item.el} />}
        </p>
      )}
      <button className="primary" onClick={onNext} autoFocus>
        Дальше
      </button>
    </div>
  );
}
