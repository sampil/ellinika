import { useEffect, useMemo, useState } from 'react';
import { hasGreekVoice } from '../audio/speak';
import { loadContent } from '../content/load';
import type { Item, Lesson } from '../content/types';
import { getCurrentProfile, PROFILES, setCurrentProfile, type ProfileId } from '../profiles/profiles';
import type { Exercise } from '../session/exercises';
import { Home } from './Home';
import { ProfilePicker } from './ProfilePicker';
import { SessionScreen } from './SessionScreen';

export function App({ content }: { content?: { items: Item[]; lessons: Lesson[] } }) {
  const { items } = useMemo(() => content ?? loadContent(), [content]);
  const [profile, setProfile] = useState<ProfileId | null>(getCurrentProfile);
  const [session, setSession] = useState<Exercise[] | null>(null);
  const [hasVoice, setHasVoice] = useState(false);

  useEffect(() => {
    hasGreekVoice().then(setHasVoice);
  }, []);

  const pick = (id: ProfileId | null) => {
    setCurrentProfile(id);
    setProfile(id);
    setSession(null);
  };

  if (!profile) return <ProfilePicker onPick={pick} />;

  if (session) {
    return (
      <SessionScreen profileId={profile} exercises={session} hasVoice={hasVoice} onExit={() => setSession(null)} />
    );
  }

  return (
    <>
      <header className="header">
        <span className="who">{PROFILES.find((p) => p.id === profile)?.name}</span>
        <button className="ghost" onClick={() => pick(null)}>Сменить</button>
      </header>
      <Home profileId={profile} items={items} hasVoice={hasVoice} onStart={setSession} />
    </>
  );
}
