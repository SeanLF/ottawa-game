import { z } from "zod";
import raw from "./animation-frames.json" with { type: "json" };
import { backwards } from "./reporter-animations.ts";

const table = z.strictObject({ still: z.record(z.string(), z.string()) }).parse(raw),
  STILL: Readonly<Record<string, string>> = table.still;
export const beatAt = (act: readonly number[], t: number): number => {
  const f = t * act[2] + act[3];
  return ((f % act[1]) + act[1]) % act[1];
};
export const shifted = (had: readonly number[], [first, count, fps, phase]: readonly number[], t: number): number[] => {
  const kept = had[7] === 1;
  return had[0] === first
    ? [first, count, fps, phase, had[4] ?? 0, had[5] ?? 1, had[6] ?? 0, had[7] ?? 0]
    : [first, count, fps, phase, kept ? had[4] : had[0], kept ? had[5] : had[1], kept ? had[6] : beatAt(had, t), 1];
};
export const stillOf = (act: string): string => STILL[act] ?? "stand";
export const movingOf = (act: string): string =>
  Object.keys(STILL).find((k) => STILL[k] === act && !backwards(k)) ?? "walk";
