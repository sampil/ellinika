import { useEffect, useState } from 'react';
import { speak } from '../../audio/speak';
import type { Article as Art } from '../../content/types';
import { ruOf } from '../display';
import type { ExerciseProps } from '../types';

export function Article({ exercise, onDone, hasVoice = false }: ExerciseProps<'article'>) {
  const { item } = exercise;
  const [picked, setPicked] = useState<Art | null>(null);
  // the word alone gives no hint about its article
  useEffect(() => {
    if (hasVoice) speak(item.el);
  }, [item.el, hasVoice]);
  const choose = (a: Art) => {
    if (picked) return;
    setPicked(a);
    if (hasVoice) speak(`${a} ${item.el}`);
    onDone([{ itemId: item.id, result: a === item.article ? 'correct' : 'wrong' }]);
  };
  const stateOf = (a: Art) =>
    !picked ? '' : `${a === picked ? 'picked' : ''} ${a === item.article ? 'right' : a === picked ? 'wrong' : ''}`;
  const plural = item.article === 'οι' || item.article === 'τα';
  const choices: Art[] = plural ? ['οι', 'τα'] : ['ο', 'η', 'το'];
  return (
    <div className="card">
      <p className="label">Какой артикль?</p>
      <h2 className="greek">… {item.el}</h2>
      <p className="translation">{ruOf(item)}</p>
      <div className="options row">
        {choices.map((a) => (
          <button
            key={a}
            className={`option greek ${stateOf(a)}`}
            aria-disabled={!!picked}
            onClick={() => choose(a)}
          >
            {a}
          </button>
        ))}
      </div>
    </div>
  );
}
