const synth = (): SpeechSynthesis | undefined =>
  typeof window !== 'undefined' ? (window as { speechSynthesis?: SpeechSynthesis }).speechSynthesis : undefined;

const greekVoice = (): SpeechSynthesisVoice | undefined =>
  synth()?.getVoices().find((v) => v.lang.toLowerCase().startsWith('el'));

/** Resolves true if a Greek voice is available; waits for `voiceschanged` up to `timeoutMs`. */
export function hasGreekVoice(timeoutMs = 1500): Promise<boolean> {
  const s = synth();
  if (!s) return Promise.resolve(false);
  if (greekVoice()) return Promise.resolve(true);
  return new Promise((resolve) => {
    const done = () => {
      s.removeEventListener?.('voiceschanged', done);
      clearTimeout(timer);
      resolve(!!greekVoice());
    };
    const timer = setTimeout(done, timeoutMs);
    s.addEventListener?.('voiceschanged', done);
  });
}

let last = { text: '', at: 0 };

/**
 * Says Greek text. queue — wait for what is being said instead of cutting it off.
 * The same text again within 1.5 s is skipped (a tap and its feedback often say the same word).
 */
export function speak(text: string, opts: { queue?: boolean } = {}): void {
  const s = synth();
  if (!s || typeof SpeechSynthesisUtterance === 'undefined') return;
  const now = Date.now();
  if (text === last.text && now - last.at < 1500) return;
  last = { text, at: now };
  if (!opts.queue) s.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'el-GR';
  u.rate = 0.9;
  const v = greekVoice();
  if (v) u.voice = v;
  s.speak(u);
}
