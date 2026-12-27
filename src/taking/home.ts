import { cityOf } from "../cities/city.ts";
import { z } from "zod";
import type { State } from "../core/world.ts";
import raw from "./home.json" with { type: "json" };

const n = z.number().positive(),
  lines = z.array(z.string().min(1).max(110)).min(1);
export const homes = z
  .strictObject({
    why: z.string(),
    sees: n,
    pace: n,
    hand: n,
    loses: n,
    leads: n,
    pace2: n,
    beside: n,
    calls: n,
    quiet: n,
    place: z.strictObject({ x: z.number(), y: z.number(), face: z.number() }),
    says: z.string(),
    words: z.strictObject({ motor: lines, broke: lines, any: lines, old: lines, solemn: lines }),
  })
  .parse(raw);
export type Why = "motor" | "broke" | "any" | "solemn";
/** What happens to a child instead of an arrest: an officer walks up, takes it by the hand, and brings it home while it is dark. */
export type Walk =
  { does: "comes" | "leads" | "calls"; since: number; why: Why } | { does: "rests"; since: number } | null;
/** One step of it. `far`: metres between them, null when nobody who minds children is near. */
export const walked = (
  was: Walk,
  { t, far, asks }: { t: number; far: number | null /** What the child just did. */; asks: Why | null },
): Walk => {
  if (!was) return asks && far !== null && far < homes.sees ? { does: "comes", since: t, why: asks } : null;
  const past = t - was.since;
  if (was.does === "rests") return past > homes.quiet ? null : was;
  if (was.does === "comes")
    return far === null || past > homes.loses ? null : far < homes.hand ? { ...was, does: "leads", since: t } : was;
  if (was.does === "leads") return past > homes.leads ? { ...was, does: "calls", since: t } : was;
  return past > homes.calls ? { does: "rests", since: t } : was;
};
/** What stands on the dark screen. In the 1890s nobody rings, and at the War Memorial nobody jokes. */
export const callOf = (why: Why, style: State["style"], roll: number): string => {
  const all = why === "solemn" ? homes.words.solemn : cityOf(style).year !== null ? homes.words.old : homes.words[why];
  return all[Math.min(all.length - 1, Math.floor(roll * all.length))];
};
