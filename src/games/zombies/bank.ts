import type { Way } from "../sounds.ts";
import { clips, cuts, GAP, type Spoken } from "./clips.ts";

const OPENS = 0.12,
  EARLY = 0.004,
  SOUND = 343,
  SOFT = 2600;
interface Cut {
  from: number;
  long: number;
}
interface File {
  wave: AudioBuffer;
  cuts: Record<Spoken, Cut[]>;
}
/** Decoders put a little silence in front, each its own length, so a recording begins where it is first loud. */
export const starts = (wave: Float32Array, rate: number, from: number, long: number): number => {
  for (
    let k = Math.max(0, Math.floor((from - GAP / 2) * rate)),
      last = Math.min(wave.length, Math.floor((from + long) * rate));
    k < last;
    k += 1
  )
    if (Math.abs(wave[k]) > OPENS) return Math.max(0, k / rate - EARLY);
  return from;
};
/** The recordings of the weapons. `into` is where all sounds of a game go. */
export const bank = (into: (c: AudioContext) => AudioNode) => {
  const files = new Map<string, File | null>();
  const load = async (c: AudioContext, name: string): Promise<void> => {
    if (files.has(name) || !clips[name]) return;
    files.set(name, null);
    const r = await fetch(`/sounds/${name}.mp3`);
    if (!r.ok) throw new Error(`${name}.mp3 ${r.status}`);
    const wave = await c.decodeAudioData(await r.arrayBuffer()),
      data = wave.getChannelData(0),
      spans = cuts(clips[name]),
      of = (is: Spoken): Cut[] =>
        spans[is].map(([from, long]) => ({ from: starts(data, wave.sampleRate, from, long), long }));
    files.set(name, {
      wave,
      cuts: { shot: of("shot"), out: of("out"), in: of("in"), slide: of("slide"), empty: of("empty") },
    });
  };
  const say = (
    c: AudioContext,
    name: string,
    is: Spoken,
    loud: number,
    {
      after = 0,
      way,
      walls = [],
    }: { after?: number; way?: Way; walls?: readonly { far: number; left: number }[] } = {},
  ): boolean => {
    const file = files.get(name);
    if (!file) {
      load(c, name).catch((e: unknown) => {
        console.warn("no recording", String(e));
      });
      return false;
    }
    const list = file.cuts[is],
      one = list[Math.floor(Math.random() * list.length)];
    if (!one) return false;
    const rate = 0.96 + Math.random() * 0.08,
      near = way ? 1 / (1 + (way.far / (way.reach ?? 9)) ** 2) : 1;
    const sends = (gain: number, left: number, wait: number, soft: number): void => {
      const s = c.createBufferSource(),
        g = c.createGain(),
        pan = c.createStereoPanner();
      s.buffer = file.wave;
      s.playbackRate.value = rate;
      g.gain.value = gain;
      pan.pan.value = Math.max(-0.9, Math.min(0.9, -left));
      if (soft) {
        const f = c.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = soft;
        s.connect(f).connect(g);
      } else s.connect(g);
      g.connect(pan).connect(into(c));
      s.start(c.currentTime + after + wait, one.from, one.long);
    };
    sends(loud * near, way?.left ?? 0, 0, 0);
    for (const { far, left } of walls)
      sends((loud * 0.42) / (1 + far / 14), left, (2 * far) / SOUND, SOFT / (1 + far / 25));
    return true;
  };
  return { load, say };
};
/** The walls that throw a shot back: how far each is to his left, right, front and back, as far as an echo can be told from the shot. */
export const echoes = (
  wall: (x: number, y: number) => boolean,
  x: number,
  y: number,
  look: number,
): { far: number; left: number }[] =>
  (
    [
      [1.5708, 1],
      [-1.5708, -1],
      [0, 0],
      [3.1416, 0],
    ] as const
  ).flatMap(([turn, left]) => {
    const dx = Math.cos(look + turn),
      dy = Math.sin(look + turn);
    for (let far = 3; far < 60; far += 1.5) if (wall(x + dx * far, y + dy * far)) return [{ far, left: left * 0.7 }];
    return [];
  });
