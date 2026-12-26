import type { Climate } from "./calendar";
import type { Light } from "./light";
import type { Factors } from "./neon/rules";
import neon from "./neon/look.json";
import bygone from "./old/look.json";
import type { State } from "./state";

/** One version of the city as a row: what differs from Today, over which it lies. The blocks, houses, traffic and people stay those of Today. */
export interface Version { /** Without an hour of its own the clock goes on. */ hour?: number; open?: boolean; lit?: number[]; air: Partial<Climate>; light: Partial<Omit<Light, "way">>; day: number; /** Factors on the light of Today by day and by night, for a version whose sun keeps its course. */ times?: { day: Factors; night: Factors }; /** How much smoke hangs in the air, 0 to 1. */ coal?: number; /** Which share of the lit windows of Today is lit, in offices and in homes. */ windows?: number[]; wet?: number; haze?: number }
const rows: Partial<Record<State["style"], Version>> = { cyberpunk: neon as unknown as Version, old: bygone };
export const versionOf = (style: State["style"]): Version | null => rows[style] ?? null;
let kept: Pick<State, "hour" | "now"> | null = null;
/** What the clock does when he comes into a version with an hour of its own, and when he leaves it: his own hour comes back, unless he chose another one meanwhile. */
export const clockFor = (now: Pick<State, "style" | "hour" | "now">, old: Pick<State, "style">): Partial<State> | null => {
  const into = versionOf(now.style)?.hour, from = versionOf(old.style)?.hour;
  if (into !== undefined && from === undefined) { kept = { hour: now.hour, now: now.now }; return { hour: into }; }
  const back = from !== undefined && into === undefined && now.hour === from ? kept ?? { now: true } : null;
  if (into === undefined) kept = null;
  return back;
};
