import { speak } from '../audio/speak';

export function SpeakButton({ text, big = false }: { text: string; big?: boolean }) {
  return (
    <button type="button" className={big ? 'speak speak-big' : 'speak'} aria-label="Озвучить" onClick={() => speak(text)}>
      🔊
    </button>
  );
}
