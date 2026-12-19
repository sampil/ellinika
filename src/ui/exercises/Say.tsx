import { useState } from 'react';
import { speak } from '../../audio/speak';
import { elWithArticle, ruOf } from '../display';
import { Example } from '../Feedback';
import { Picture } from '../Picture';
import { SpeakButton } from '../SpeakButton';
import type { ExerciseProps } from '../types';

/**
 * Say it aloud, from memory: the quickest full recall, and practice for the speaking part
 * of the exam. Then see and hear the answer and grade yourself.
 */
export function Say({ exercise, onDone, hasVoice = false }: ExerciseProps<'say'>) {
  const { item, prompt } = exercise;
  const [shown, setShown] = useState(false);
  const show = () => {
    setShown(true);
    if (hasVoice) speak(item.el);
  };
  const grade = (result: 'correct' | 'almost' | 'wrong') => onDone([{ itemId: item.id, result }]);
  return (
    <div className="card say">
      <p className="label">Скажи вслух по-гречески</p>
      <Picture item={item} />
      {prompt === 'ru' && <h2>{ruOf(item)}</h2>}
      {!shown ? (
        <button className="primary" onClick={show}>Показать ответ</button>
      ) : (
        <>
          <div className="say-answer">
            <h2 className="greek" lang="el">{elWithArticle(item)} {hasVoice && <SpeakButton text={item.el} />}</h2>
            {prompt === 'picture' && <p className="translation">{ruOf(item)}</p>}
            {item.hint && <p className="hint">💡 {item.hint}</p>}
            {item.type === 'word' && item.example && <Example example={item.example} hasVoice={hasVoice} />}
          </div>
          <p className="label">Получилось?</p>
          <div className="grade-row">
            <button className="option grade wrong-grade" onClick={() => grade('wrong')}>Не вспомнил</button>
            <button className="option grade almost-grade" onClick={() => grade('almost')}>С трудом</button>
            <button className="option grade right-grade" onClick={() => grade('correct')}>Вспомнил</button>
          </div>
        </>
      )}
    </div>
  );
}
