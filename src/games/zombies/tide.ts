import type { Spot } from "../index.ts";
import { distance } from "../places.ts";
import { register, type Wave } from "../register.ts";

/** Where the round stands: which wave, whether it comes or he has a pause before it, since when, and how many of it have come. */
export interface Tide {
  wave: number;
  phase: "comes" | "rests";
  since: number;
  sent: number;
  last: number;
}
interface Now {
  t: number /** How many of them are still about. */;
  left: number /** Seconds between two waves. */;
  rest: number;
}
const { cap, growth, intervalMin, intervalFactor } = register.zombies.numbers;
export const countOf = ({ sorts }: Pick<Wave, "sorts">): number => Object.values(sorts).reduce((a, n) => a + n, 0);
/** The waves of the table, and after the last one that same wave again and again, a fifth larger each time. */
export const waveAt = (waves: readonly Wave[], k: number): Wave => {
  const last = waves[waves.length - 1],
    over = k - waves.length + 1;
  if (over <= 0) return { ...waves[k], together: Math.min(cap, waves[k].together) };
  return {
    says: `Wave ${k + 1}.`,
    together: cap,
    every: Math.max(intervalMin, last.every * intervalFactor ** over),
    sorts: Object.fromEntries(Object.entries(last.sorts).map(([id, n]) => [id, Math.round(n * (1 + growth * over))])),
  };
};
/** Which sort comes as the `k`th of a wave: they are spread evenly over it, so that the rare ones come in its middle and not all at its end. */
export const whichOf = ({ sorts }: Pick<Wave, "sorts">, k: number): string => {
  const all = Object.entries(sorts),
    total = countOf({ sorts }),
    came = all.map(() => 0);
  let which = 0;
  for (let n = 0; n <= k; n += 1) {
    which = all.reduce(
      (best, [, many], q) =>
        (many * (n + 1)) / total - came[q] > (all[best][1] * (n + 1)) / total - came[best] ? q : best,
      0,
    );
    came[which] += 1;
  }
  return all[which][0];
};
export const begins = (t: number, wave = 0): Tide => ({ wave, phase: "comes", since: t, sent: 0, last: -Infinity });
/** A wave ends when all of it came and its last one is down; the next one follows after the pause. */
export const flows = (now: Tide, waves: readonly Wave[], { t, left, rest }: Now): Tide => {
  if (now.phase === "comes" && now.sent >= countOf(waveAt(waves, now.wave)) && !left)
    return { wave: now.wave + 1, phase: "rests", since: t, sent: 0, last: -Infinity };
  return now.phase === "rests" && t - now.since >= rest ? { ...now, phase: "comes", since: t } : now;
};
export const due = (now: Tide, waves: readonly Wave[], { t, left }: Now): boolean => {
  if (now.phase === "rests") return false;
  const wave = waveAt(waves, now.wave);
  return now.sent < countOf(wave) && left < wave.together && t - now.last >= wave.every;
};
export const sent = (now: Tide, t: number): Tide => ({ ...now, sent: now.sent + 1, last: t });
/** One of them lost him, or was called: one more has to come for it. */
export const owes = (now: Tide): Tide => ({ ...now, sent: Math.max(0, now.sent - 1) });

export const waveCenter = (you: Spot, destination: Spot | null, arrival: number): Spot =>
  destination && distance(destination, you) <= arrival ? destination : you;
