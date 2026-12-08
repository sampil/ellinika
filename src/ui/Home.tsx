import { useEffect, useState } from 'react';
import type { Item } from '../content/types';
import type { ProfileId } from '../profiles/profiles';
import { getEvents } from '../progress/store';
import { buildSession, todayCounts } from '../session/session';
import type { Exercise } from '../session/exercises';
import { computeStates } from '../srs/srs';

interface Props {
  profileId: ProfileId;
  items: Item[];
  hasVoice: boolean;
  onStart: (exercises: Exercise[]) => void;
  /** Start a session as soon as progress is loaded («Ещё занятие»). */
  autoStart?: boolean;
}

export function Home({ profileId, items, hasVoice, onStart, autoStart }: Props) {
  const [data, setData] = useState<Awaited<ReturnType<typeof load>> | null>(null);

  async function load() {
    const events = await getEvents(profileId);
    const states = computeStates(events);
    const now = new Date();
    return { events, states, now, counts: todayCounts({ items, states, events, now }) };
  }

  useEffect(() => {
    let alive = true;
    load().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [profileId, items]);

  useEffect(() => {
    if (autoStart && data) start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, data]);

  function start() {
    if (!data) return;
    const { states, events } = data;
    onStart(buildSession({ items, states, events, now: new Date(), hasVoice, rng: Math.random }));
  }

  if (!data) return <div className="screen center">Загрузка…</div>;
  const { counts } = data;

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
    </div>
  );
}
