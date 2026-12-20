import { useState } from 'react';
import { getDeviceId, type ProfileId } from '../profiles/profiles';
import { appendEvent, type Result } from '../progress/store';
import type { Slip } from '../text/greek';
import type { Exercise } from '../session/exercises';
import { Feedback } from './Feedback';
import { ReportButton } from './Report';
import { Article } from './exercises/Article';
import { BuildPhrase } from './exercises/BuildPhrase';
import { Choose } from './exercises/Choose';
import { Intro } from './exercises/Intro';
import { Pairs } from './exercises/Pairs';
import { TypeGreek } from './exercises/TypeGreek';
import { FillLetters } from './exercises/FillLetters';
import { BuildWord } from './exercises/BuildWord';
import { FillGap } from './exercises/FillGap';
import { Say } from './exercises/Say';
import { Dictation } from './exercises/Dictation';
import { ListenPic } from './exercises/ListenPic';
import type { ItemResult } from './types';

interface Props {
  profileId: ProfileId;
  exercises: Exercise[];
  hasVoice: boolean;
  onExit: () => void;
  /** Start the next session right away. */
  onMore?: () => void;
}

type Entry = { ex: Exercise; retry: boolean };

/**
 * Puts `now` right after position `at`, and `later` further on with growing gaps:
 * 2 and 6 exercises after (when there are three), the last one at the end of the session.
 */
export function spread(q: Entry[], at: number, now: Exercise[], later: Exercise[]): Entry[] {
  const out = [...q.slice(0, at + 1), ...now.map((ex) => ({ ex, retry: true })), ...q.slice(at + 1)];
  const base = at + now.length;
  const gaps = later.length >= 3 ? [2, 6] : [2];
  const last = later[later.length - 1];
  let shift = 0;
  later.slice(0, -1).forEach((ex, i) => {
    const p = Math.min(out.length, base + gaps[Math.min(i, gaps.length - 1)] + shift + 1);
    out.splice(p, 0, { ex, retry: true });
    shift++;
  });
  if (last) out.push({ ex: last, retry: true });
  return out;
}

const worst = (rs: ItemResult[]): Result =>
  rs.some((r) => r.result === 'wrong') ? 'wrong' : rs.some((r) => r.result === 'almost') ? 'almost' : 'correct';

export function SessionScreen({ profileId, exercises, hasVoice, onExit, onMore }: Props) {
  const [queue, setQueue] = useState<Entry[]>(() =>
    exercises.map((ex) => ({ ex, retry: false })),
  );
  const [pos, setPos] = useState(0);
  const [feedback, setFeedback] = useState<{ result: Result; slip?: Slip; typed?: string } | null>(null);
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
      // Не знал: сразу карточка, затем ещё три попытки с растущими паузами (через 2, через 6, в конце).
      setQueue((q) => spread(q, pos, [check.card], check.steps));
    } else if (res === 'wrong' && current.ex.onWrong && !current.retry) {
      // Ошибся в повторе: ещё раз через пару заданий и в конце занятия.
      setQueue((q) => spread(q, pos, [], current.ex.onWrong!));
    }
    const slip = results.length === 1 ? results[0].slip : undefined;
    if (res === 'almost' && slip === 'spelling' && !check && !current.retry) {
      // Вспомнил, но описался: ещё раз написать в конце занятия.
      const { onWrong: _w, ...again } = current.ex;
      setQueue((q) => spread(q, pos, [], [again as Exercise]));
    }
    // «Скажи вслух» уже показал ответ — сразу дальше
    if (current.ex.kind === 'say') setPos(pos + 1);
    else setFeedback({ result: res, slip, typed: results.length === 1 ? results[0].typed : undefined });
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
        {onMore && <button className="primary" onClick={onMore}>Ещё 5 минут</button>}
        <button className="ghost" onClick={onExit}>На главную</button>
      </div>
    );
  }

  const ex = current.ex;
  const key = `${pos}`;
  const reportItem = 'item' in ex ? ex.item : ex.kind === 'pairs' ? ex.items[0] : null;
  return (
    <div className="screen session">
      <div className="topbar">
        <button className="ghost" aria-label="Закончить" onClick={onExit}>✕</button>
        <div className="progress"><div style={{ width: `${(pos / queue.length) * 100}%` }} /></div>
        {reportItem && <ReportButton key={`r${pos}`} profileId={profileId} item={reportItem} exercise={ex} where={ex.kind} />}
      </div>
      <div className={feedback ? 'locked' : ''}>
        {ex.kind === 'intro' && <Intro key={key} exercise={ex} onDone={handleDone} hasVoice={hasVoice} />}
        {(ex.kind === 'choose-ru' || ex.kind === 'choose-el' || ex.kind === 'listen-choose' || ex.kind === 'pic-choose') && (
          <Choose key={key} exercise={ex} onDone={handleDone} hasVoice={hasVoice} />
        )}
        {ex.kind === 'pairs' && <Pairs key={key} exercise={ex} onDone={handleDone} hasVoice={hasVoice} />}
        {ex.kind === 'article' && <Article key={key} exercise={ex} onDone={handleDone} hasVoice={hasVoice} />}
        {ex.kind === 'build-phrase' && <BuildPhrase key={key} exercise={ex} onDone={handleDone} hasVoice={hasVoice} />}
        {ex.kind === 'type-el' && <TypeGreek key={key} exercise={ex} onDone={handleDone} />}
        {ex.kind === 'fill-letters' && <FillLetters key={key} exercise={ex} onDone={handleDone} />}
        {ex.kind === 'build-word' && <BuildWord key={key} exercise={ex} onDone={handleDone} />}
        {ex.kind === 'say' && <Say key={key} exercise={ex} onDone={handleDone} hasVoice={hasVoice} />}
        {ex.kind === 'dictation' && <Dictation key={key} exercise={ex} onDone={handleDone} />}
        {ex.kind === 'listen-pic' && <ListenPic key={key} exercise={ex} onDone={handleDone} />}
        {ex.kind === 'fill-gap' && <FillGap key={key} exercise={ex} onDone={handleDone} hasVoice={hasVoice} />}
      </div>
      {feedback && <Feedback
          exercise={ex} result={feedback.result} slip={feedback.slip} typed={feedback.typed} hasVoice={hasVoice} onNext={next}
        >
          {reportItem && <ReportButton profileId={profileId} item={reportItem} exercise={ex} where={ex.kind} answer={feedback.typed} label="⚑ Пожаловаться" className="chip report" />}
        </Feedback>}
    </div>
  );
}
