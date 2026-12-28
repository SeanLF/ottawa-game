import { z } from "zod";
import raw from "./weights.json" with { type: "json" };

const kilos = z.record(z.string(), z.number().positive());
const { holds, his, fleets, models } = z
  .strictObject({ holds: z.number().min(1), his: kilos, fleets: kilos, models: kilos })
  .parse(raw);
export const seat: { of: () => { ride: string; model: string } | null } = { of: () => null };
export const lost: { ride: string | null; kilos: number } = { ride: null, kilos: 0 };
const modelled = (model = ""): number | undefined =>
  models[Object.keys(models).find((m) => model === m || model.startsWith(`${m}-`)) ?? ""];
export const weightOf = (
  ride: string | null,
  model = seat.of()?.ride === ride ? seat.of()?.model : undefined,
): number =>
  (modelled(model) ?? his[ride ?? "walk"] ?? his.walk) - (ride !== null && ride === lost.ride ? lost.kilos : 0);
export const heft = ({ fleet, model }: { fleet: string; model: string }): number =>
  modelled(model) ?? fleets[fleet] ?? his.car;
export const share = (mine: number, theirs: number): number =>
  mine >= theirs * holds ? 0 : theirs >= mine * holds ? 1 : theirs / (mine + theirs);
