import type { Article as Art } from '../../content/types';
import { ruOf } from '../display';
import type { ExerciseProps } from '../types';

export function Article({ exercise, onDone }: ExerciseProps<'article'>) {
  const { item } = exercise;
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
            className="option greek"
            onClick={() => onDone([{ itemId: item.id, result: a === item.article ? 'correct' : 'wrong' }])}
          >
            {a}
          </button>
        ))}
      </div>
    </div>
  );
}
