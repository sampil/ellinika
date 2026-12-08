import { useCallback, useEffect, useMemo, useState } from 'react';
import { hasGreekVoice } from '../audio/speak';
import { loadContent } from '../content/load';
import type { Item, Lesson, Topic } from '../content/types';
import { getCurrentProfile, PROFILES, setCurrentProfile, type ProfileId } from '../profiles/profiles';
import type { Exercise } from '../session/exercises';
import { Home, type View } from './Home';
import { WordsScreen } from './WordsScreen';
import { itemsOfTopic, RECENT_TOPIC, recentItems } from '../session/topics';
import { ProfilePicker } from './ProfilePicker';
import { SessionScreen } from './SessionScreen';
import { FamilyCode } from './FamilyCode';
import { SyncError, type SyncApi } from '../sync/api';
import { getFamilyCode, setFamilyCode } from '../sync/code';
import { defaultApi } from '../sync/config';
import { syncProfile } from '../sync/sync';

interface AppProps {
  content?: { items: Item[]; lessons: Lesson[]; topics?: Topic[] };
  /** null — синхронизация выключена. */
  api?: SyncApi | null;
}

export function App({ content, api = defaultApi }: AppProps) {
  const { items, lessons, topics = [] } = useMemo(() => content ?? loadContent(), [content]);
  const [view, setView] = useState<View>({ kind: 'home' });
  const [profile, setProfile] = useState<ProfileId | null>(getCurrentProfile);
  const [session, setSession] = useState<Exercise[] | null>(null);
  const [hasVoice, setHasVoice] = useState(false);
  const [code, setCode] = useState<string | null>(getFamilyCode);
  const [homeVersion, setHomeVersion] = useState(0);
  const [autoStart, setAutoStart] = useState(false);

  const sync = useCallback(async () => {
    if (!api || !code || !profile) return;
    try {
      const { pulled } = await syncProfile(api, code, profile);
      if (pulled) setHomeVersion((v) => v + 1);
    } catch (err) {
      if (err instanceof SyncError && err.kind === 'bad-code') {
        setFamilyCode(null);
        setCode(null);
      }
      // network: офлайн или проект спит — догоним в следующий раз
    }
  }, [api, code, profile]);

  useEffect(() => {
    if (!session) sync();
  }, [sync, session]);

  useEffect(() => {
    window.addEventListener('online', sync);
    return () => window.removeEventListener('online', sync);
  }, [sync]);

  useEffect(() => {
    hasGreekVoice().then(setHasVoice);
  }, []);

  const pick = (id: ProfileId | null) => {
    setCurrentProfile(id);
    setProfile(id);
    setSession(null);
    setView({ kind: 'home' });
  };

  if (api && !code) return <FamilyCode api={api} onDone={() => setCode(getFamilyCode())} />;

  if (!profile) return <ProfilePicker onPick={pick} />;

  if (session) {
    return (
      <SessionScreen
        profileId={profile} exercises={session} hasVoice={hasVoice}
        onExit={() => setSession(null)}
        onMore={() => { setAutoStart(true); setSession(null); }}
      />
    );
  }

  const onStart = (ex: Exercise[]) => { setAutoStart(false); setSession(ex); };
  const home = () => { setAutoStart(false); setView({ kind: 'home' }); };

  if (view.kind !== 'home') {
    const topicItems =
      view.kind === 'words' ? items.filter((i) => !i.retired)
      : view.topic.id === RECENT_TOPIC.id ? recentItems(items, lessons)
      : itemsOfTopic(view.topic, items);
    return (
      <WordsScreen
        key={`${profile}:${homeVersion}:${view.kind === 'topic' ? view.topic.id : 'words'}`}
        profileId={profile} items={topicItems} pool={items} hasVoice={hasVoice}
        title={view.kind === 'words' ? 'Все слова' : view.topic.title}
        emoji={view.kind === 'words' ? '📖' : view.topic.emoji}
        search={view.kind === 'words'} autoStart={autoStart}
        onBack={home} onStart={onStart}
      />
    );
  }

  return (
    <>
      <header className="header">
        <span className="who">{PROFILES.find((p) => p.id === profile)?.name}</span>
        <button className="ghost" onClick={() => pick(null)}>Сменить</button>
      </header>
      <Home
        key={`${profile}:${homeVersion}`} profileId={profile} items={items} lessons={lessons} topics={topics}
        hasVoice={hasVoice} autoStart={autoStart} onStart={onStart} onOpen={setView}
      />
    </>
  );
}
