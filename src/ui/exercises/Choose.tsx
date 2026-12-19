import { useEffect, useState } from 'react';
import { speak } from '../../audio/speak';
import { elWithArticle, ruOf } from '../display';
import { Picture } from '../Picture';
import { SpeakButton } from '../SpeakButton';
import type { ExerciseProps } from '../types';

type Props = ExerciseProps<'choose-ru' | 'choose-el' | 'listen-choose' | 'pic-choose'>;

export function Choose({ exercise, onDone, hasVoice = false }: Props) {
  const { kind, item, options } = exercise;
  const [picked, setPicked] = useState<string | null>(null);

  const choose = (o: typeof item) => {
    if (picked) return;
    setPicked(o.id);
    if (hasVoice) speak(kind === 'choose-ru' ? item.el : o.el);
    onDone([{ itemId: item.id, result: o.id === item.id ? 'correct' : 'wrong' }]);
  };
  const stateOf = (o: typeof item) =>
    !picked ? '' : `${o.id === picked ? 'picked' : ''} ${o.id === item.id ? 'right' : o.id === picked ? 'wrong' : ''}`;
  // the Greek prompt is said aloud when shown; «Выбери по-гречески» stays silent: that would be the answer
  useEffect(() => {
    if (kind === 'listen-choose' || (kind === 'choose-ru' && hasVoice)) speak(item.el);
  }, [kind, item.el, hasVoice]);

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
          <Picture item={item} />
          <h2>{ruOf(item)}</h2>
        </>
      )}
      {kind === 'pic-choose' && (
        <>
          <p className="label">Что на картинке? Выбери по-гречески</p>
          <Picture item={item} />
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
            className={`${kind === 'choose-ru' ? 'option' : 'option greek'} ${stateOf(o)}`}
            aria-disabled={!!picked}
            onClick={() => choose(o)}
          >
            {label(o)}
          </button>
        ))}
      </div>
    </div>
  );
}
