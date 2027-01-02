import { phone, spare, tablet } from "../quality/settings.ts";
import shouts from "./announcer-lines.json" with { type: "json" };
import { budgetFor, evict, type Held, KEEP_MS, single } from "./audio-cache.ts";
import bank from "./bank.json" with { type: "json" };
import told from "./spoken-lines.json" with { type: "json" };
import { silent } from "./synth.ts";

export interface Clip {
  id: string;
  file: string;
  loudness: number;
  loop: boolean | number[];
  told?: boolean;
}
export interface Wave {
  wave: AudioBuffer;
  from: number;
}
const LEVEL = -18,
  RATE = spare ? tablet.soundRate : 44100,
  OPENS = 0.02,
  PRIMED = 0.1;
const clips = new Map<string, Clip>(
    [
      ...bank,
      ...Object.entries<number>({
        ...shouts.clips,
        ...Object.fromEntries(Object.entries<number>(told.clips).map(([id, l]) => [`said-${id}`, l])),
        ...Object.fromEntries(Object.entries<number>(told.fr.clips).map(([id, l]) => [`said-fr-${id}`, l])),
      }).map(([id, loudness]) => ({ id, file: `${id}.m4a`, loudness, loop: false, told: id.startsWith("said-") })),
    ].map((c) => [c.id, c]),
  ),
  waves = new Map<string, Wave | null>(),
  used = new Map<string, number>(),
  sizes = new Map<string, number>(),
  dropped = new Set<string>(),
  BUDGET = budgetFor(phone),
  nowMs = (): number => performance.now();
let first: Promise<void> | null = null;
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
const trim = (): void => {
  const now = nowMs(),
    held: Held[] = [...waves].map(([id, entry]) => ({
      id,
      stays: entry !== null && single(clips.get(id) ?? { loop: true }, entry.wave.duration),
      bytes: entry ? (sizes.get(id) ?? 0) : 0,
      used: used.get(id) ?? 0,
      loading: entry === null,
    }));
  for (const id of evict(held, BUDGET, now, KEEP_MS)) {
    waves.delete(id);
    used.delete(id);
    sizes.delete(id);
    dropped.add(id);
  }
};
const load = async ({ id, file, loudness }: Clip): Promise<void> => {
  if (waves.has(id)) return;
  waves.set(id, null);
  used.set(id, nowMs());
  dropped.delete(id);
  const r = await fetch(`/sounds/${file}?${loudness}`);
  if (!r.ok) throw new Error(`${file} ${r.status}`);
  const wave = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await r.arrayBuffer());
  sizes.set(id, wave.length * wave.numberOfChannels * 4);
  waves.set(id, { wave, from: opens(wave) });
  used.set(id, nowMs());
  trim();
};
export const clipOf = (id: string): Clip | undefined => clips.get(id);
export const waveOf = (id: string): Wave | null => {
  const found = waves.get(id) ?? null;
  if (found) used.set(id, nowMs());
  else if (dropped.has(id)) bring([id]);
  return found;
};
export const bring = (ids: readonly string[]): void => {
  const now = nowMs();
  for (const id of ids) {
    const clip = clips.get(id);
    if (!clip) continue;
    used.set(id, now);
    load(clip).catch((e: unknown) => {
      console.warn("no recording", String(e));
    });
  }
};
export const want = (ids: readonly string[]): void => {
  const now = nowMs();
  for (const id of ids) if (clips.has(id)) used.set(id, now);
  if (!silent())
    void begun().then(() => {
      bring(ids);
    });
};
export const even = (loudness: number): number => 10 ** ((LEVEL - loudness) / 20);
