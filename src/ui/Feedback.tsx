import { useEffect, useState } from 'react';
import type { Mark } from '../progress/marks';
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
  /** Mark the item yourself: «знаю», «не знаю», «подтянуть». */
  onMark?: (mark: Mark) => void;
}

const MARKS: { mark: Mark; label: string }[] = [
  { mark: 'know', label: 'Знаю' },
  { mark: 'dont-know', label: 'Не знаю' },
  { mark: 'focus', label: 'Подтянуть' },
];

export function Feedback({ exercise, result, hasVoice, onNext, onMark }: Props) {
  const [marked, setMarked] = useState<Mark | null>(null);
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
      {item && onMark && (
        <div className="mark-row">
          {MARKS.map(({ mark, label }) => (
            <button
              key={mark} className={`chip ${marked === mark ? 'on' : ''}`} disabled={!!marked && marked !== mark}
              onClick={() => { if (!marked) { setMarked(mark); onMark(mark); } }}
            >
              {marked === mark ? `✓ ${label}` : label}
            </button>
          ))}
        </div>
      )}
      <button className="primary" onClick={onNext} autoFocus>
        Дальше
      </button>
    </div>
  );
}
