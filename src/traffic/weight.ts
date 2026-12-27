import { z } from "zod";
import raw from "./weights.json" with { type: "json" };

const kilos = z.record(z.string(), z.number().positive());
/** Kilograms with whoever sits on it, and how many times heavier somebody has to be to stand like a wall. */
const { holds, his, fleets, models } = z
  .strictObject({ holds: z.number().min(1), his: kilos, fleets: kilos, models: kilos })
  .parse(raw);
/** The truck under him has lost its load: which one, and how many kilograms. */
export const lost: { ride: string | null; kilos: number } = { ride: null, kilos: 0 };
export const weightOf = (ride: string | null): number =>
  (his[ride ?? "walk"] ?? his.walk) - (ride !== null && ride === lost.ride ? lost.kilos : 0);
export const heft = ({ fleet, model }: { fleet: string; model: string }): number =>
  models[Object.keys(models).find((m) => model === m || model.startsWith(`${m}-`)) ?? ""] ?? fleets[fleet] ?? his.car;
/** Two touch: how much of the way apart the first one has to go, 0 to 1. The other goes the rest. */
export const share = (mine: number, theirs: number): number =>
  mine >= theirs * holds ? 0 : theirs >= mine * holds ? 1 : theirs / (mine + theirs);
