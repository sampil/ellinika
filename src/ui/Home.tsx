import { useEffect } from 'react';
import type { Item, Lesson, Topic } from '../content/types';
import type { ProfileId } from '../profiles/profiles';
import { buildSession, todayCounts } from '../session/session';
import type { Exercise } from '../session/exercises';
import { itemsOfTopic, RECENT_TOPIC, recentItems, topicProgress } from '../session/topics';
import { useProgress } from './useProgress';

export type View = { kind: 'home' } | { kind: 'topic'; topic: Topic } | { kind: 'words' };

interface Props {
  profileId: ProfileId;
  items: Item[];
  lessons: Lesson[];
  topics: Topic[];
  hasVoice: boolean;
  onStart: (exercises: Exercise[]) => void;
  onOpen: (view: View) => void;
  /** Start a session as soon as progress is loaded («Ещё занятие»). */
  autoStart?: boolean;
}

export function Home({ profileId, items, lessons, topics, hasVoice, onStart, onOpen, autoStart }: Props) {
  const data = useProgress(profileId);

  function start() {
    if (!data) return;
    onStart(buildSession({ items, states: data.states, events: data.events, now: new Date(), hasVoice, rng: Math.random }));
  }
  useEffect(() => {
    if (autoStart && data) start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, data]);

  if (!data) return <div className="screen center">Загрузка…</div>;
  const counts = todayCounts({ items, states: data.states, events: data.events, now: data.now });
  const recent = recentItems(items, lessons);
  const rows: { topic: Topic; items: Item[] }[] = [
    ...(recent.length && recent.length < items.length ? [{ topic: RECENT_TOPIC, items: recent }] : []),
    ...topics.map((t) => ({ topic: t, items: itemsOfTopic(t, items) })),
  ];

  return (
    <div className="screen">
      <div className="stats">
        <div className="stat" aria-label={`Повторить: ${counts.due}`}><b aria-hidden="true">{counts.due}</b><span aria-hidden="true">Повторить</span></div>
        <div className="stat" aria-label={`Новых: ${counts.fresh}`}><b aria-hidden="true">{counts.fresh}</b><span aria-hidden="true">Новых</span></div>
        <div className="stat" aria-label={`Выучено: ${counts.learned}`}><b aria-hidden="true">{counts.learned}</b><span aria-hidden="true">Выучено</span></div>
      </div>
      <p className="hint-line">
        {counts.due > 0
          ? 'Сначала повторим то, что пора, потом новое и слабые места.'
          : 'Повторять пока нечего — занимаемся новым и слабыми местами, сколько хочется.'}
      </p>
      <button className="primary big" onClick={start}>Начать</button>

      <h2 className="section">Темы</h2>
      <div className="topics">
        {rows.map(({ topic, items: ti }) => {
          const p = topicProgress(ti, data.states);
          return (
            <button key={topic.id} className="topic" onClick={() => onOpen({ kind: 'topic', topic })}>
              <span className="topic-emoji" aria-hidden="true">{topic.emoji}</span>
              <span className="topic-title">{topic.title}</span>
              <span className="topic-meta">{p.learned}/{p.total}</span>
              <span className="bar" aria-hidden="true"><span style={{ width: `${(p.learned / Math.max(1, p.total)) * 100}%` }} /></span>
            </button>
          );
        })}
        <button className="topic" onClick={() => onOpen({ kind: 'words' })}>
          <span className="topic-emoji" aria-hidden="true">📖</span>
          <span className="topic-title">Все слова</span>
          <span className="topic-meta">{items.length}</span>
        </button>
      </div>
    </div>
  );
}
