import { useCallback, useEffect, useMemo, useState } from 'react';
import { hasGreekVoice } from '../audio/speak';
import { loadContent } from '../content/load';
import type { Item, Lesson } from '../content/types';
import { getCurrentProfile, PROFILES, setCurrentProfile, type ProfileId } from '../profiles/profiles';
import type { Exercise } from '../session/exercises';
import { Home } from './Home';
import { ProfilePicker } from './ProfilePicker';
import { SessionScreen } from './SessionScreen';
import { FamilyCode } from './FamilyCode';
import { SyncError, type SyncApi } from '../sync/api';
import { getFamilyCode, setFamilyCode } from '../sync/code';
import { defaultApi } from '../sync/config';
import { syncProfile } from '../sync/sync';

interface AppProps {
  content?: { items: Item[]; lessons: Lesson[] };
  /** null — синхронизация выключена. */
  api?: SyncApi | null;
}

export function App({ content, api = defaultApi }: AppProps) {
  const { items } = useMemo(() => content ?? loadContent(), [content]);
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

  return (
    <>
      <header className="header">
        <span className="who">{PROFILES.find((p) => p.id === profile)?.name}</span>
        <button className="ghost" onClick={() => pick(null)}>Сменить</button>
      </header>
      <Home key={`${profile}:${homeVersion}`} profileId={profile} items={items} hasVoice={hasVoice} autoStart={autoStart}
        onStart={(ex) => { setAutoStart(false); setSession(ex); }} />
    </>
  );
}
