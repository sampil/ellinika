import { PROFILES, type ProfileId } from '../profiles/profiles';

/** The name's first letter, in Greek where the letter has a twin: Семён → Σ, Кэтрин → Κ. */
const GREEK_INITIAL: Record<string, string> = { С: 'Σ', К: 'Κ', М: 'Μ', А: 'Α', Т: 'Τ', Н: 'Ν', Е: 'Ε', О: 'Ο', П: 'Π', Р: 'Ρ', Л: 'Λ', Д: 'Δ', Г: 'Γ', Ф: 'Φ' };

export function ProfilePicker({ onPick }: { onPick: (id: ProfileId) => void }) {
  return (
    <div className="screen center">
      <div className="logo" lang="el">Ελληνικά</div>
      <h1>Кто занимается?</h1>
      <div className="profiles">
        {PROFILES.map((p) => (
          <button key={p.id} className="profile" onClick={() => onPick(p.id)}>
            <span className="avatar" aria-hidden="true">{GREEK_INITIAL[p.name[0]] ?? p.name[0]}</span>
            {p.name}
          </button>
        ))}
      </div>
    </div>
  );
}
