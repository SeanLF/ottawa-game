import type { Event } from "../../base/core/game-events.ts";
import { counts, type Now, type When } from "./rules.ts";
export interface Heckle {
  id: string;
  when: When;
  says: readonly string[];
}
export interface Tongue {
  last: number;
  times: Readonly<Record<string, readonly number[]>>;
  next: Readonly<Record<string, number>>;
}
export const QUIET: Tongue = { last: -Infinity, times: {}, next: {} };
const REST = 14;
export const heckled = (
  all: readonly Heckle[],
  was: Tongue,
  e: Event,
  now: Now,
): { tongue: Tongue; says: string | null } => {
  let { last, times, next } = was,
    says: string | null = null;
  for (const { id, when, says: lines } of all) {
    if (!counts(when, e, now)) continue;
    const lately = [...(times[id] ?? []).filter((t) => now.t - t < (when.within ?? Infinity)), now.t].slice(
      -when.count,
    );
    times = { ...times, [id]: lately };
    if (says || lately.length < when.count || now.t - last < REST) continue;
    const k = next[id] ?? 0;
    says = lines[k % lines.length];
    next = { ...next, [id]: k + 1 };
    last = now.t;
  }
  return { tongue: { last, times, next }, says };
};
