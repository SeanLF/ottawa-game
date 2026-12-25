import { silent, type sounds, type Way } from "../games/sounds.ts";
import bank from "./bank.json" with { type: "json" };
import events from "./events.json" with { type: "json" };

export type Heard = keyof typeof events;
type From = Pick<Way, "left" | "far">;
interface Clip { id: string; file: string; loudness: number; loop: boolean | number[] }

const LEVEL = -18, RATE = 44100, CLEAR = 20000, AIR = 90, OPENS = 0.02, PRIMED = 0.1, SIDE = 0.9, SLIDES = 0.25, FORGETS = 1.2;
const clips = new Map<string, Clip>(bank.map((c) => [c.id, c])), waves = new Map<string, { wave: AudioBuffer; from: number } | null>();
let first: Promise<void> | null = null;
/** He has pressed something: before that a page may not sound, so nothing is loaded for it either. */
const begun = (): Promise<void> => (first ??= new Promise((done) => { for (const e of ["keydown", "pointerdown"]) addEventListener(e, () => { done(); }, { once: true, passive: true }); }));
/** A decoder may put a little silence in front. */
const opens = (wave: AudioBuffer): number => { const data = wave.getChannelData(0), last = Math.min(data.length, PRIMED * wave.sampleRate); for (let k = 0; k < last; k += 1) if (Math.abs(data[k]) > OPENS) return Math.max(0, k / wave.sampleRate - 0.002); return 0; };
const load = async ({ id, file }: Clip): Promise<void> => {
  if (waves.has(id)) return;
  waves.set(id, null);
  const r = await fetch(`/sounds/${file}`);
  if (!r.ok) throw new Error(`${file} ${r.status}`);
  const wave = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await r.arrayBuffer());
  waves.set(id, { wave, from: opens(wave) });
};
const brings = (event: Heard): void => { for (const id of events[event].clips) { const clip = clips.get(id); if (clip) load(clip).catch((e: unknown) => { console.warn("no recording", String(e)); }); } };
/** How loud a clip is from there: every clip is brought to one loudness, then the event and the distance count. */
export const level = ({ loud, reach }: { loud: number; reach: number }, loudness: number, much: number, far: number): number => Math.min(1, loud * much * 10 ** ((LEVEL - loudness) / 20)) / (1 + (far / reach) ** 2);
/** Plays the recordings of bank.json by the events of events.json, through the `sounds()` of whoever asks, so with his switch, his distances and his dullness. */
export const recorded = ({ play, into }: Pick<ReturnType<typeof sounds>, "play" | "into">) => {
  const said = new Map<Heard, string>();
  /** What far sounds lose first is their high part. */
  const from = (c: AudioContext, { left, far }: From): { air: BiquadFilterNode; gain: GainNode; pan: StereoPannerNode } => { const air = c.createBiquadFilter(), gain = c.createGain(), pan = c.createStereoPanner(); air.type = "lowpass"; air.frequency.value = CLEAR / (1 + far / AIR); pan.pan.value = Math.max(-SIDE, Math.min(SIDE, -left)); air.connect(gain).connect(pan).connect(into(c)); return { air, gain, pan }; };
  const wants = (...all: Heard[]): void => { if (!silent()) void begun().then(() => { all.forEach(brings); }); };
  return {
    /** Loads what will be needed soon, as soon as he has pressed something. */
    wants,
    /** One of the clips of an event, never the same twice in a row. `made` stands in until a recording is there. */
    say: (event: Heard, way: From = { left: 0, far: 0 }, { after = 0, much = 1, made }: { after?: number; much?: number; made?: (c: AudioContext) => void } = {}): void => play((c) => {
      const row = events[event], here = row.clips.filter((id) => waves.get(id)), fresh = here.filter((id) => id !== said.get(event)), id = (fresh.length ? fresh : here)[Math.floor(Math.random() * (fresh.length || here.length))], clip = clips.get(id), file = waves.get(id);
      if (!clip || !file) { brings(event); made?.(c); return; }
      said.set(event, id);
      const s = c.createBufferSource(), { air, gain } = from(c, way);
      s.buffer = file.wave;
      s.playbackRate.value = 1 + (Math.random() * 2 - 1) * row.vary;
      gain.gain.value = level(row, clip.loudness, much, way.far);
      s.connect(air);
      s.start(c.currentTime + after, file.from);
    }),
    /** A clip that goes round. It is told again and again how loud it is; when nobody tells it any more, it fades by itself. */
    runs: (event: Heard) => {
      const row = events[event], clip = clips.get(row.clips[0]);
      wants(event);
      let on: { c: AudioContext; s: AudioBufferSourceNode; way: ReturnType<typeof from> } | null = null;
      return (much: number, way: From = { left: 0, far: 0 }): void => {
        const file = clip && waves.get(clip.id);
        if (!file || (much <= 0 && !on)) return;
        play((c) => {
          if (on?.c !== c) {
            const s = c.createBufferSource(), [a, b] = Array.isArray(clip.loop) ? clip.loop : [0, file.wave.duration];
            Object.assign(s, { buffer: file.wave, loop: true, loopStart: a, loopEnd: b });
            on = { c, s, way: from(c, way) };
            on.way.gain.gain.value = 0;
            s.connect(on.way.air);
            s.start(0, a + Math.random() * (b - a));
          }
          const t = c.currentTime, { air, gain, pan } = on.way;
          gain.gain.cancelScheduledValues(t);
          gain.gain.setTargetAtTime(level(row, clip.loudness, Math.max(0, much), way.far), t, SLIDES);
          gain.gain.setTargetAtTime(0, t + FORGETS, SLIDES);
          air.frequency.setTargetAtTime(CLEAR / (1 + way.far / AIR), t, SLIDES);
          pan.pan.setTargetAtTime(Math.max(-SIDE, Math.min(SIDE, -way.left)), t, SLIDES);
        });
      };
    },
  };
};
