import { useEffect, type ReactNode } from 'react';
import { spellingDiff, type Slip } from '../text/greek';
import { speak } from '../audio/speak';
import type { Exercise } from '../session/exercises';
import type { Result } from '../progress/store';
import { elWithArticle, ruOf } from './display';
import { SpeakButton } from './SpeakButton';

interface Props {
  exercise: Exercise;
  result: Result;
  /** Why the answer is «almost»: only the stress, or only the spelling. */
  slip?: Slip;
  /** What was written. */
  typed?: string;
  hasVoice: boolean;
  onNext: () => void;
  /** Extra controls under the answer (the complaint button). */
  children?: ReactNode;
}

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

/** The right spelling with the letters written otherwise marked. */
function Spelling({ typed, el }: { typed: string; el: string }) {
  return (
    <>
      {spellingDiff(typed, el).map((r, i) => (r.wrong ? <mark key={i} className="slip">{r.text}</mark> : <span key={i}>{r.text}</span>))}
    </>
  );
}

export function Feedback({ exercise, result, slip, typed, hasVoice, onNext, children }: Props) {
  const item = 'item' in exercise ? exercise.item : null;
  // in a sentence exercise the answer is the whole phrase
  const shown = exercise.kind === 'fill-gap' ? exercise.phrase : item;
  useEffect(() => {
    if (hasVoice && shown) speak(shown.el, { queue: true });
  }, [hasVoice, shown]);
  const spelling = result === 'almost' && slip === 'spelling' && !!typed;
  const title = result === 'correct' || result === 'known' ? 'Верно!' : spelling ? 'Вспомнил! Но пишется чуть иначе' : result === 'almost' ? 'Почти!' : 'Не совсем';
  const article = shown && shown.type === 'word' && shown.article ? `${shown.article} ` : '';
  return (
    <div className={`feedback ${result}`} role="status">
      <h3>{title}</h3>
      {shown && spelling && (
        <>
          <p className="typed">Ты написал: <span className="greek">{typed}</span></p>
          <p>
            Правильно: <span className="greek">{article}<Spelling typed={typed.replace(article.trim(), '').trim()} el={shown.el} /></span> — {ruOf(shown)}{' '}
            {hasVoice && <SpeakButton text={shown.el} />}
          </p>
        </>
      )}
      {shown && !spelling && (
        <p>
          {result === 'almost' && 'Ударение: '}
          {result === 'wrong' && 'Правильно: '}
          <span className="greek">{elWithArticle(shown)}</span> — {ruOf(shown)}{' '}
          {hasVoice && <SpeakButton text={shown.el} />}
        </p>
      )}
      {shown?.hint && result !== 'correct' && result !== 'known' && <p className="hint">💡 {shown.hint}</p>}
      {item && shown === item && item.type === 'word' && item.example && <Example example={item.example} hasVoice={hasVoice} />}
      {children}
      <button className="primary" onClick={onNext} autoFocus>
        Дальше
      </button>
    </div>
  );
}
