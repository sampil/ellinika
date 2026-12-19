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

/** A short sentence showing how the word is used. */
export function Example({ example, hasVoice }: { example: { el: string; ru: string }; hasVoice: boolean }) {
  return (
    <p className="example">
      <span className="greek" lang="el">{example.el}</span>{' '}
      {hasVoice && <SpeakButton text={example.el} />}
      <span className="example-ru">{example.ru}</span>
    </p>
  );
}

export function Feedback({ exercise, result, hasVoice, onNext, onMark }: Props) {
  const [marked, setMarked] = useState<Mark | null>(null);
  const item = 'item' in exercise ? exercise.item : null;
  // in a sentence exercise the answer is the whole phrase
  const shown = exercise.kind === 'fill-gap' ? exercise.phrase : item;
  useEffect(() => {
    if (hasVoice && shown) speak(shown.el, { queue: true });
  }, [hasVoice, shown]);
  const title = result === 'correct' || result === 'known' ? 'Верно!' : result === 'almost' ? 'Почти!' : 'Не совсем';
  return (
    <div className={`feedback ${result}`} role="status">
      <h3>{title}</h3>
      {shown && (
        <p>
          {result === 'almost' && 'Ударение: '}
          {result === 'wrong' && 'Правильно: '}
          <span className="greek">{elWithArticle(shown)}</span> — {ruOf(shown)}{' '}
          {hasVoice && <SpeakButton text={shown.el} />}
        </p>
      )}
      {shown?.hint && result !== 'correct' && result !== 'known' && <p className="hint">💡 {shown.hint}</p>}
      {item && shown === item && item.type === 'word' && item.example && <Example example={item.example} hasVoice={hasVoice} />}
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
