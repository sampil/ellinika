import { useEffect, useMemo, useState } from 'react';
import { speak } from '../audio/speak';
import type { Item } from '../content/types';
import type { ProfileId } from '../profiles/profiles';
import { markItem, type Mark } from '../progress/marks';
import type { Exercise } from '../session/exercises';
import { buildSession } from '../session/session';
import { topicProgress } from '../session/topics';
import { normalize, stripTonos } from '../text/greek';
import { elWithArticle, ruOf } from './display';
import { Example } from './Feedback';
import { useProgress } from './useProgress';
import { getAloud } from '../profiles/settings';
import { ReportButton } from './Report';
import { Emoji, Picture } from './Picture';

interface Props {
  profileId: ProfileId;
  title: string;
  emoji: string;
  items: Item[];
  /** The whole notebook: answer options and notebook order. */
  pool: Item[];
  hasVoice: boolean;
  search?: boolean;
  autoStart?: boolean;
  onBack: () => void;
  onStart: (exercises: Exercise[]) => void;
}

const LEVEL_LABEL = ['новое', 'учу', 'выучено', 'выучено', 'выучено'];
const fold = (s: string) => stripTonos(normalize(s));

export function WordsScreen({ profileId, title, emoji, items, pool, hasVoice, search, autoStart, onBack, onStart }: Props) {
  const [version, setVersion] = useState(0);
  const data = useProgress(profileId, version);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const shown = useMemo(() => {
    const q = fold(query.trim());
    if (!q) return items;
    return items.filter((i) => fold(i.el).includes(q) || i.ru.some((r) => r.toLowerCase().includes(query.trim().toLowerCase())));
  }, [items, query]);

  const start = () => {
    if (!data) return;
    onStart(buildSession({ items, pool, states: data.states, events: data.events, now: new Date(), hasVoice, rng: Math.random, aloud: getAloud() }));
  };
  useEffect(() => {
    if (autoStart && data) start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, data]);

  const mark = async (id: string, m: Mark) => {
    await markItem(profileId, id, m);
    setOpen(null);
    setVersion((v) => v + 1);
  };

  if (!data) return <div className="screen center">Загрузка…</div>;
  const p = topicProgress(items, data.states);

  return (
    <div className="screen">
      <div className="topic-head">
        <button className="ghost" onClick={onBack} aria-label="Назад">←</button>
        <h1><Emoji glyph={emoji} className="inline" /> {title}</h1>
      </div>
      <p className="hint-line">{p.total} · выучено {p.learned} · встречалось {p.seen}</p>
      <div className="bar" aria-hidden="true"><div style={{ width: `${(p.learned / Math.max(1, p.total)) * 100}%` }} /></div>
      {!search && <button className="primary" onClick={start}>Начать</button>}
      {search && (
        <input
          type="search" className="greek-input search" placeholder="Поиск по-гречески или по-русски"
          value={query} onChange={(e) => setQuery(e.target.value)}
        />
      )}
      <ul className="words" aria-label="Слова">
        {shown.map((i) => {
          const level = data.states.get(i.id)?.level ?? 0;
          const recall = (data.states.get(i.id)?.recall?.level ?? 0) >= 2;
          const focused = data.focus.has(i.id);
          return (
            <li key={i.id} className={open === i.id ? 'open' : ''}>
              <button
                className="word-row"
                onClick={() => { setOpen(open === i.id ? null : i.id); if (hasVoice) speak(i.el); }}
              >
                <span className="word-el greek">{elWithArticle(i)}</span>
                <span className="word-ru">{ruOf(i)}</span>
                <span className="word-state" aria-label={`${i.el}: ${focused ? 'подтянуть' : LEVEL_LABEL[level]}${recall ? ', вспоминаю' : ''}`}>
                  {focused && '🎯 '}
                  {recall && <span className="recall-mark" title="Вспоминаю сам">✍️</span>}
                  {[1, 2, 3, 4].map((n) => <i key={n} className={n <= level ? 'dot on' : 'dot'} />)}
                </span>
              </button>
              {open === i.id && <Picture item={i} small />}
              {open === i.id && i.hint && <p className="hint">💡 {i.hint}</p>}
              {open === i.id && i.type === 'word' && i.example && <Example example={i.example} hasVoice={hasVoice} />}
              {open === i.id && (
                <div className="mark-row">
                  <button className="chip good" onClick={() => mark(i.id, 'know')}>Знаю</button>
                  <button className="chip bad" onClick={() => mark(i.id, 'dont-know')}>Не знаю</button>
                  <button className="chip" onClick={() => mark(i.id, focused ? 'unfocus' : 'focus')}>
                    {focused ? 'Не подтягивать' : 'Подтянуть'}
                  </button>
                  <ReportButton profileId={profileId} item={i} where="list" label="⚑ Пожаловаться" className="chip report" />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
