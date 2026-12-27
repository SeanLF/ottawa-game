import { sounds } from "../games/sounds.ts";
import { clipOf, even, want, waveOf } from "./clips.ts";
import table from "./moments.json" with { type: "json" };
import { above, hush } from "./out.ts";

export type Moment = keyof typeof table.moments;
interface Row {
  rank: number;
  holds: number /** Seconds in which the same one is not heard again. */;
  rests?: number;
  loud: number;
  lasts: number;
  hush?: number;
  notes: (string | number)[][];
}
export interface Busy {
  rank: number;
  until: number;
}
const BREATH = 40,
  ATONCE = 2,
  ENDS = 0.012,
  FADES = 0.3,
  all: Record<Moment, Row> = table.moments,
  notes: Record<string, Record<string, number>> = table.notes;
export const rowOf = (name: Moment): Row => all[name];
/** The clip whose own pitch lies nearest to a note, and how much faster it has to run to become it. */
export const nearest = (instrument: string, pitch: number): { id: string; rate: number } => {
  const [id, own] = Object.entries(notes[instrument]).reduce((a, b) =>
    Math.abs(b[1] - pitch) < Math.abs(a[1] - pitch) ? b : a,
  );
  return { id, rate: 2 ** ((pitch - own) / 12) };
};
/** Whether a moment of this rank is heard now, while another one may still hold. */
export const heardNow = ({ rank, until }: Busy, wanted: number, now: number): boolean => now >= until || wanted > rank;
/** Of all that is asked for in one breath, the one that counts most. */
export const best = (asked: readonly Moment[]): Moment | null =>
  asked.reduce<Moment | null>((a, b) => (a && all[a].rank >= all[b].rank ? a : b), null);

const { play } = sounds(),
  lately = new Map<Moment, number>();
let busy: Busy = { rank: -1, until: 0 },
  last: { gain: GainNode; c: AudioContext } | null = null,
  asked: Moment[] = [],
  higher = 0;
/** Loads the notes, as soon as he has pressed something. */
export const tuned = (): void => want(Object.values(notes).flatMap((n) => Object.keys(n)));
/** Told of every moment that is heard, as it begins. */
export const struck = new Set<(name: Moment) => void>();
const strike = (name: Moment, by: number): void => {
  const row = all[name],
    now = performance.now() / 1000;
  if (!heardNow(busy, row.rank, now) || now - (lately.get(name) ?? -Infinity) < (row.rests ?? 0)) return;
  lately.set(name, now);
  for (const tell of struck) tell(name);
  busy = { rank: row.rank, until: now + row.holds };
  play((c) => {
    const t = c.currentTime,
      whole = c.createGain();
    if (last?.c === c) last.gain.gain.setTargetAtTime(0, t, ENDS);
    last = { gain: whole, c };
    whole.gain.value = row.loud;
    whole.connect(above(c));
    if (row.hush) hush(row.hush);
    for (const [instrument, pitch, at, loud] of row.notes) {
      const { id, rate } = nearest(String(instrument), Number(pitch) + by),
        clip = clipOf(id),
        file = waveOf(id);
      if (!clip || !file) continue;
      const s = c.createBufferSource(),
        g = c.createGain(),
        from = t + Number(at),
        ends = from + row.lasts;
      s.buffer = file.wave;
      s.playbackRate.value = rate;
      g.gain.value = Number(loud) * even(clip.loudness);
      g.gain.setTargetAtTime(0, from + row.lasts * (1 - FADES), (row.lasts * FADES) / 4);
      s.connect(g).connect(whole);
      s.start(from, file.from);
      s.stop(ends);
    }
  });
};
/** Lets him hear that something happened. The sounds of the menu come at once; of the others only the one that counts most, a breath later. `by` moves it up by so many half tones. */
export const moment = (name: Moment, by = 0): void => {
  if (all[name].rank <= ATONCE) {
    strike(name, by);
    return;
  }
  asked.push(name);
  if (by) higher = by;
  if (asked.length > 1) return;
  setTimeout(() => {
    const one = best(asked),
      up = higher;
    asked = [];
    higher = 0;
    if (one) strike(one, one === "leaf" ? up : 0);
  }, BREATH);
};
