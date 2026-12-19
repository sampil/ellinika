import { useEffect, useState } from 'react';
import type { Item, Lesson, Topic } from '../content/types';
import type { ProfileId } from '../profiles/profiles';
import { buildSession, todayCounts } from '../session/session';
import type { Exercise } from '../session/exercises';
import { freshLessons, itemsOfTopic, RECENT_TOPIC, recentItems, topicProgress } from '../session/topics';
import { dailyStats, DAY_GOAL, DAY_MIN } from '../progress/daily';
import { getAloud, setAloud } from '../profiles/settings';
import { Emoji } from './Picture';
import { useProgress } from './useProgress';
import { PROFILES } from '../profiles/profiles';
import { UpdateButton } from './UpdateButton';

/** Greek greeting for the time of day, with its Russian meaning. */
export function greeting(hour: number): { el: string; ru: string } {
  if (hour >= 4 && hour < 12) return { el: 'Καλημέρα!', ru: 'Доброе утро' };
  if (hour >= 12 && hour < 18) return { el: 'Γεια σου!', ru: 'Привет' };
  if (hour >= 18 && hour < 23) return { el: 'Καλησπέρα!', ru: 'Добрый вечер' };
  return { el: 'Καληνύχτα!', ru: 'Доброй ночи' };
}

/** «1 день», «2 дня», «5 дней». */
export function daysWord(n: number): string {
  const d = n % 10, h = n % 100;
  if (d === 1 && h !== 11) return 'день';
  if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return 'дня';
  return 'дней';
}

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
  const [aloud, setAloudState] = useState(getAloud);

  function start() {
    if (!data) return;
    const now = new Date();
    onStart(buildSession({
      items, states: data.states, events: data.events, now, hasVoice, rng: Math.random, aloud: getAloud(),
      recentLessons: freshLessons(lessons, now),
    }));
  }
  useEffect(() => {
    if (autoStart && data) start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, data]);

  if (!data) return <div className="screen center">Загрузка…</div>;
  const counts = todayCounts({ items, states: data.states, events: data.events, now: data.now });
  const day = dailyStats(data.events, data.now);
  const goal = Math.min(100, Math.round((day.today / DAY_GOAL) * 100));
  const mins = Math.floor(day.today);
  const recent = recentItems(items, lessons);
  const rows: { topic: Topic; items: Item[] }[] = [
    ...(recent.length && recent.length < items.length ? [{ topic: RECENT_TOPIC, items: recent }] : []),
    ...topics.map((t) => ({ topic: t, items: itemsOfTopic(t, items) })),
  ];

  const hello = greeting(new Date().getHours());
  const name = PROFILES.find((p) => p.id === profileId)?.name;

  return (
    <div className="screen">
      <h1 className="hello">
        <span className="greek" lang="el">{hello.el}</span>
        <span className="hello-ru">{hello.ru}{name ? `, ${name}` : ''}</span>
      </h1>
      <div className="day-goal">
        <span className="ring big" aria-hidden="true" style={{ '--p': goal } as React.CSSProperties}>
          <span>{day.today >= DAY_GOAL ? '🏆' : day.today >= DAY_MIN ? '✅' : '⏱️'}</span>
        </span>
        <div className="day-text">
          <b>Сегодня {mins} из {DAY_GOAL} мин</b>
          <span>{day.today >= DAY_MIN ? 'Минимум на сегодня есть' : `Минимум — ${DAY_MIN} минут`}</span>
          <span className="streak">{day.streak > 0 ? `🔥 ${day.streak} ${daysWord(day.streak)} подряд` : 'Серия начнётся сегодня'}</span>
        </div>
      </div>
      <div className="stats">
        <div className="stat" aria-label={`Повторить: ${counts.due}`}><b aria-hidden="true">{counts.due}</b><span aria-hidden="true">Повторить</span></div>
        <div className="stat" aria-label={`Новых: ${counts.fresh}`}><b aria-hidden="true">{counts.fresh}</b><span aria-hidden="true">Новых</span></div>
        <div className="stat" aria-label={`Узнаю: ${counts.learned}`}><b aria-hidden="true">{counts.learned}</b><span aria-hidden="true">Узнаю</span></div>
        <div className="stat" aria-label={`Вспоминаю: ${counts.recalled}`}><b aria-hidden="true">{counts.recalled}</b><span aria-hidden="true">Вспоминаю</span></div>
      </div>
      <button className="primary big" onClick={start}>Начать · 5 минут</button>
      <label className="toggle">
        <input type="checkbox" checked={aloud} onChange={(e) => { setAloud(e.target.checked); setAloudState(e.target.checked); }} />
        <span>🗣️ Можно говорить вслух</span>
      </label>

      <h2 className="section">Темы</h2>
      <div className="topics">
        {rows.map(({ topic, items: ti }) => {
          const p = topicProgress(ti, data.states);
          return (
            <button key={topic.id} className={topic.id === RECENT_TOPIC.id ? 'topic recent' : 'topic'} onClick={() => onOpen({ kind: 'topic', topic })}>
              <span className="ring" aria-hidden="true" style={{ '--p': Math.round((p.learned / Math.max(1, p.total)) * 100) } as React.CSSProperties}>
                <span><Emoji glyph={topic.emoji} /></span>
              </span>
              <span className="topic-title">{topic.title}</span>
              <span className="topic-meta">{p.learned} из {p.total}</span>
            </button>
          );
        })}
        <button className="topic" onClick={() => onOpen({ kind: 'words' })}>
          <span className="ring" aria-hidden="true"><span><Emoji glyph="📖" /></span></span>
          <span className="topic-title">Все слова</span>
          <span className="topic-meta">{items.length} с поиском</span>
        </button>
      </div>
      <UpdateButton />
    </div>
  );
}
