import { PROFILES, type ProfileId } from '../profiles/profiles';

export function ProfilePicker({ onPick }: { onPick: (id: ProfileId) => void }) {
  return (
    <div className="screen center">
      <div className="logo greek">Ελληνικά</div>
      <h1>Кто занимается?</h1>
      <div className="profiles">
        {PROFILES.map((p) => (
          <button key={p.id} className="profile" onClick={() => onPick(p.id)}>
            <span className="avatar" aria-hidden="true">{p.name[0]}</span>
            {p.name}
          </button>
        ))}
      </div>
    </div>
  );
}
