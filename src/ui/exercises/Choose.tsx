import { useEffect } from 'react';
import { speak } from '../../audio/speak';
import { elWithArticle, ruOf } from '../display';
import { SpeakButton } from '../SpeakButton';
import type { ExerciseProps } from '../types';

type Props = ExerciseProps<'choose-ru' | 'choose-el' | 'listen-choose'> & { hasVoice: boolean };

export function Choose({ exercise, onDone, hasVoice }: Props) {
  const { kind, item, options } = exercise;
  useEffect(() => {
    if (kind === 'listen-choose') speak(item.el);
  }, [kind, item.el]);

  const label = (o: typeof item) => (kind === 'choose-ru' ? o.ru[0] : elWithArticle(o));
  return (
    <div className="card">
      {kind === 'choose-ru' && (
        <>
          <p className="label">Как переводится?</p>
          <h2 className="greek">
            {elWithArticle(item)} {hasVoice && <SpeakButton text={item.el} />}
          </h2>
        </>
      )}
      {kind === 'choose-el' && (
        <>
          <p className="label">Выбери по-гречески</p>
          {item.type === 'word' && item.emoji && <div className="emoji">{item.emoji}</div>}
          <h2>{ruOf(item)}</h2>
        </>
      )}
      {kind === 'listen-choose' && (
        <>
          <p className="label">Что ты слышишь?</p>
          <SpeakButton text={item.el} big />
        </>
      )}
      <div className="options">
        {options.map((o) => (
          <button
            key={o.id}
            className={kind === 'choose-ru' ? 'option' : 'option greek'}
            onClick={() => onDone([{ itemId: item.id, result: o.id === item.id ? 'correct' : 'wrong' }])}
          >
            {label(o)}
          </button>
        ))}
      </div>
    </div>
  );
}
