import { silent } from "../games/sounds.ts";
import bank from "./bank.json" with { type: "json" };
import shouts from "./shouts.json" with { type: "json" };
import told from "./told.json" with { type: "json" };

export interface Clip {
  id: string;
  file: string;
  loudness: number;
  loop: boolean | number[];
}
export interface Wave {
  wave: AudioBuffer /** Where it opens: a decoder may put a little silence in front. */;
  from: number;
}
const LEVEL = -18,
  RATE = 44100,
  OPENS = 0.02,
  PRIMED = 0.1;
const clips = new Map<string, Clip>(
    [
      ...bank,
      ...Object.entries<number>({
        ...shouts.clips,
        ...Object.fromEntries(Object.entries<number>(told.clips).map(([id, l]) => [`said-${id}`, l])),
        ...Object.fromEntries(Object.entries<number>(told.fr.clips).map(([id, l]) => [`said-fr-${id}`, l])),
      }).map(([id, loudness]) => ({ id, file: `${id}.m4a`, loudness, loop: false })),
    ].map((c) => [c.id, c]),
  ),
  waves = new Map<string, Wave | null>();
let first: Promise<void> | null = null;
/** He has pressed something: before that a page may not sound, so nothing is loaded for it either. */
const begun = (): Promise<void> =>
  (first ??= new Promise((done) => {
    for (const e of ["keydown", "pointerdown"])
      addEventListener(
        e,
        () => {
          done();
        },
        { once: true, passive: true },
      );
  }));
const opens = (wave: AudioBuffer): number => {
  const data = wave.getChannelData(0),
    last = Math.min(data.length, PRIMED * wave.sampleRate);
  for (let k = 0; k < last; k += 1) if (Math.abs(data[k]) > OPENS) return Math.max(0, k / wave.sampleRate - 0.002);
  return 0;
};
/** The loudness stands in the address, so that a clip recorded again is not taken from the copy that the browser kept. */
const load = async ({ id, file, loudness }: Clip): Promise<void> => {
  if (waves.has(id)) return;
  waves.set(id, null);
  const r = await fetch(`/sounds/${file}?${loudness}`);
  if (!r.ok) throw new Error(`${file} ${r.status}`);
  const wave = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await r.arrayBuffer());
  waves.set(id, { wave, from: opens(wave) });
};
export const clipOf = (id: string): Clip | undefined => clips.get(id);
export const waveOf = (id: string): Wave | null => waves.get(id) ?? null;
export const bring = (ids: readonly string[]): void => {
  for (const id of ids) {
    const clip = clips.get(id);
    if (clip)
      load(clip).catch((e: unknown) => {
        console.warn("no recording", String(e));
      });
  }
};
/** Loads clips that will be needed soon, as soon as he has pressed something. */
export const want = (ids: readonly string[]): void => {
  if (!silent())
    void begun().then(() => {
      bring(ids);
    });
};
/** What brings a clip to the one loudness they all share. */
export const even = (loudness: number): number => 10 ** ((LEVEL - loudness) / 20);
