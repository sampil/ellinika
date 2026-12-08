import { useEffect, useState } from 'react';
import type { Item } from '../content/types';
import type { ProfileId } from '../profiles/profiles';
import { getEvents } from '../progress/store';
import { buildExtraSession, buildSession, todayCounts } from '../session/session';
import type { Exercise } from '../session/exercises';
import { computeStates } from '../srs/srs';

interface Props {
  profileId: ProfileId;
  items: Item[];
  hasVoice: boolean;
  onStart: (exercises: Exercise[]) => void;
}

export function Home({ profileId, items, hasVoice, onStart }: Props) {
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

  if (!data) return <div className="screen center">Загрузка…</div>;
  const { counts, states, events, now } = data;
  const nothing = counts.due === 0 && counts.fresh === 0;
  const seen = items.some((i) => (states.get(i.id)?.level ?? 0) >= 1);

  return (
    <div className="screen">
      <div className="stats">
        <div className="stat" aria-label={`Повторить: ${counts.due}`}><b aria-hidden="true">{counts.due}</b><span aria-hidden="true">Повторить</span></div>
        <div className="stat" aria-label={`Новых сегодня: ${counts.fresh}`}><b aria-hidden="true">{counts.fresh}</b><span aria-hidden="true">Новых сегодня</span></div>
        <div className="stat" aria-label={`Выучено: ${counts.learned}`}><b aria-hidden="true">{counts.learned}</b><span aria-hidden="true">Выучено</span></div>
      </div>
      {nothing ? (
        <div className="done-today">
          <h2>На сегодня всё 🎉</h2>
          <button
            className="primary"
            disabled={!seen}
            onClick={() => onStart(buildExtraSession({ items, states, hasVoice, rng: Math.random }))}
          >
            Ещё повторить
          </button>
        </div>
      ) : (
        <button
          className="primary big"
          onClick={() => onStart(buildSession({ items, states, events, now, hasVoice, rng: Math.random }))}
        >
          Начать
        </button>
      )}
    </div>
  );
}
