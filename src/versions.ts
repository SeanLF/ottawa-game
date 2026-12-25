import type { Climate } from "./calendar";
import type { Light } from "./light";
import neon from "./neon/look.json";
import type { State } from "./state";

/** One version of the city as a row: what differs from Today, over which it lies. The blocks, houses, traffic and people stay those of Today. */
export interface Version { hour: number; open: boolean; lit: number[]; air: Partial<Climate>; light: Partial<Omit<Light, "way">>; day: number; wet: number; haze: number }
const rows: Partial<Record<State["style"], Version>> = { cyberpunk: neon as unknown as Version };
export const versionOf = (style: State["style"]): Version | null => rows[style] ?? null;
let kept: Pick<State, "hour" | "now"> | null = null;
/** What the clock does when he comes into a version with an hour of its own, and when he leaves it: his own hour comes back, unless he chose another one meanwhile. */
export const clockFor = (now: Pick<State, "style" | "hour" | "now">, old: Pick<State, "style">): Partial<State> | null => {
  const into = versionOf(now.style), from = versionOf(old.style);
  if (into && !from) { kept = { hour: now.hour, now: now.now }; return { hour: into.hour }; }
  const back = from && !into && now.hour === from.hour ? kept ?? { now: true } : null;
  if (!into) kept = null;
  return back;
};
