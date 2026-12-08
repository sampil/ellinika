import { useState } from 'react';
import { getDeviceId, type ProfileId } from '../profiles/profiles';
import { appendEvent, type Result } from '../progress/store';
import { markItem } from '../progress/marks';
import type { Exercise } from '../session/exercises';
import { Feedback } from './Feedback';
import { Article } from './exercises/Article';
import { BuildPhrase } from './exercises/BuildPhrase';
import { Choose } from './exercises/Choose';
import { Intro } from './exercises/Intro';
import { Pairs } from './exercises/Pairs';
import { TypeGreek } from './exercises/TypeGreek';
import { FillLetters } from './exercises/FillLetters';
import { BuildWord } from './exercises/BuildWord';
import { FillGap } from './exercises/FillGap';
import type { ItemResult } from './types';

interface Props {
  profileId: ProfileId;
  exercises: Exercise[];
  hasVoice: boolean;
  onExit: () => void;
  /** Start the next session right away. */
  onMore?: () => void;
}

const worst = (rs: ItemResult[]): Result =>
  rs.some((r) => r.result === 'wrong') ? 'wrong' : rs.some((r) => r.result === 'almost') ? 'almost' : 'correct';

export function SessionScreen({ profileId, exercises, hasVoice, onExit, onMore }: Props) {
  const [queue, setQueue] = useState<{ ex: Exercise; retry: boolean }[]>(() =>
    exercises.map((ex) => ({ ex, retry: false })),
  );
  const [pos, setPos] = useState(0);
  const [feedback, setFeedback] = useState<Result | null>(null);
  const [score, setScore] = useState({ right: 0, total: 0 });

  const current = queue[pos];

  async function handleDone(results: ItemResult[]) {
    const deviceId = getDeviceId();
    const at = new Date().toISOString();
    const check = 'check' in current.ex ? current.ex.check : undefined;
    for (const r of results) {
      const result: Result = check?.easy && r.result === 'correct' ? 'known' : r.result;
      await appendEvent({
        id: crypto.randomUUID(), profileId, itemId: r.itemId, exercise: current.ex.kind,
        result, at, deviceId,
      });
    }
    if (current.ex.kind === 'intro') {
      setPos(pos + 1);
      return;
    }
    const res = worst(results);
    setScore((s) => ({ right: s.right + (res === 'wrong' ? 0 : 1), total: s.total + 1 }));
    if (res === 'wrong' && check) {
      // Не знал: сразу карточка, а закрепляющее задание — в конце занятия.
      const [card, follow] = check.onFail;
      setQueue((q) => [...q.slice(0, pos + 1), { ex: card, retry: true }, ...q.slice(pos + 1), { ex: follow, retry: true }]);
    } else if (res === 'wrong' && !current.retry) {
      setQueue((q) => [...q, { ex: current.ex, retry: true }]);
    }
    setFeedback(res);
  }

  const next = () => {
    setFeedback(null);
    setPos(pos + 1);
  };

  if (!current) {
    return (
      <div className="screen center">
        <h1>Готово!</h1>
        <p className="big-number">{score.right} из {score.total} верно</p>
        {onMore && <button className="primary" onClick={onMore}>Ещё занятие</button>}
        <button className="ghost" onClick={onExit}>На главную</button>
      </div>
    );
  }

  const ex = current.ex;
  const key = `${pos}`;
  return (
    <div className="screen session">
      <div className="topbar">
        <button className="ghost" aria-label="Закончить" onClick={onExit}>✕</button>
        <div className="progress"><div style={{ width: `${(pos / queue.length) * 100}%` }} /></div>
      </div>
      <div className={feedback ? 'locked' : ''}>
        {ex.kind === 'intro' && <Intro key={key} exercise={ex} onDone={handleDone} hasVoice={hasVoice} />}
        {(ex.kind === 'choose-ru' || ex.kind === 'choose-el' || ex.kind === 'listen-choose') && (
          <Choose key={key} exercise={ex} onDone={handleDone} hasVoice={hasVoice} />
        )}
        {ex.kind === 'pairs' && <Pairs key={key} exercise={ex} onDone={handleDone} hasVoice={hasVoice} />}
        {ex.kind === 'article' && <Article key={key} exercise={ex} onDone={handleDone} hasVoice={hasVoice} />}
        {ex.kind === 'build-phrase' && <BuildPhrase key={key} exercise={ex} onDone={handleDone} hasVoice={hasVoice} />}
        {ex.kind === 'type-el' && <TypeGreek key={key} exercise={ex} onDone={handleDone} />}
        {ex.kind === 'fill-letters' && <FillLetters key={key} exercise={ex} onDone={handleDone} />}
        {ex.kind === 'build-word' && <BuildWord key={key} exercise={ex} onDone={handleDone} />}
        {ex.kind === 'fill-gap' && <FillGap key={key} exercise={ex} onDone={handleDone} hasVoice={hasVoice} />}
      </div>
      {feedback && <Feedback
          exercise={ex} result={feedback} hasVoice={hasVoice} onNext={next}
          onMark={'item' in ex ? (m) => { void markItem(profileId, ex.item.id, m); } : undefined}
        />}
    </div>
  );
}
