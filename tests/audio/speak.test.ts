import { hasGreekVoice, speak } from '../../src/audio/speak';

type FakeVoice = { lang: string; name: string };
function installSynth(voices: FakeVoice[]) {
  const spoken: SpeechSynthesisUtterance[] = [];
  const synth = {
    getVoices: () => voices,
    speak: (u: SpeechSynthesisUtterance) => spoken.push(u),
    cancel: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  (globalThis as any).SpeechSynthesisUtterance = class {
    text: string; lang = ''; rate = 1; voice: unknown = null;
    constructor(t: string) { this.text = t; }
  };
  return { synth, spoken };
}

afterEach(() => {
  delete (window as any).speechSynthesis;
});

test('no speech API: no voice and speak does not throw', async () => {
  delete (window as any).speechSynthesis;
  expect(await hasGreekVoice(10)).toBe(false);
  expect(() => speak('γεια')).not.toThrow();
});

test('only english voices: no greek voice', async () => {
  installSynth([{ lang: 'en-US', name: 'Alex' }]);
  expect(await hasGreekVoice(10)).toBe(false);
});

test('greek voice is found and used', async () => {
  const { spoken, synth } = installSynth([{ lang: 'en-US', name: 'Alex' }, { lang: 'el-GR', name: 'Melina' }]);
  expect(await hasGreekVoice(10)).toBe(true);
  speak('γεια');
  expect(synth.cancel).toHaveBeenCalled();
  expect(spoken).toHaveLength(1);
  expect(spoken[0].lang).toBe('el-GR');
  expect(spoken[0].rate).toBe(0.9);
});

test('the same text twice in a row is spoken once; queue does not cut the previous one', async () => {
  const { spoken, synth } = installSynth([{ lang: 'el-GR', name: 'Melina' }]);
  speak('θάλασσα');
  speak('θάλασσα', { queue: true });
  expect(spoken).toHaveLength(1);
  synth.cancel.mockClear();
  speak('σπίτι', { queue: true });
  expect(synth.cancel).not.toHaveBeenCalled();
  expect(spoken.map((u) => u.text)).toEqual(['θάλασσα', 'σπίτι']);
});
