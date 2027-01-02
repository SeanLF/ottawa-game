import { z } from "zod";
import { cityOf } from "../../base/city-styles/city.ts";
import type { State } from "../../base/core/world-settings.ts";
import raw from "./escort-rules.json" with { type: "json" };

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
export type Walk =
  { does: "comes" | "leads" | "calls"; since: number; why: Why } | { does: "rests"; since: number } | null;
export const walked = (was: Walk, { t, far, asks }: { t: number; far: number | null; asks: Why | null }): Walk => {
  if (!was) return asks && far !== null && far < homes.sees ? { does: "comes", since: t, why: asks } : null;
  const past = t - was.since;
  if (was.does === "rests") return past > homes.quiet ? null : was;
  if (was.does === "comes")
    return far === null || past > homes.loses ? null : far < homes.hand ? { ...was, does: "leads", since: t } : was;
  if (was.does === "leads") return past > homes.leads ? { ...was, does: "calls", since: t } : was;
  return past > homes.calls ? { does: "rests", since: t } : was;
};
export const callOf = (why: Why, style: State["style"], roll: number): string => {
  const all = why === "solemn" ? homes.words.solemn : cityOf(style).year !== null ? homes.words.old : homes.words[why];
  return all[Math.min(all.length - 1, Math.floor(roll * all.length))];
};
