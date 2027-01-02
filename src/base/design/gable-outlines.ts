import { z } from "zod";
import raw from "./gable-outlines.json" with { type: "json" };

const point = z.strictObject({
  u: z.number(),
  v: z.number(),
  out: z.number().optional(),
  along: z.number().optional(),
  up: z.number().optional(),
});
const points = z.strictObject({ points: z.array(point).min(2) });
const steps = z.strictObject({
  steps: z.strictObject({
    tread: z.number().positive(),
    least: z.int().min(1),
    end: z.number().nonnegative(),
    up: z.number(),
  }),
});
export const row = z.union([points, steps]);
const table = z.record(z.enum(["gable", "gambrel", "crow", "curved", "parapet"]), row).parse(raw);

export const outline = (name: string, reach: number, rise: number): [number, number][] => {
  const found = table[name as keyof typeof table];
  if (!found) throw new Error(`unknown outline ${name}`);
  if ("steps" in found) {
    const { tread, least, end, up } = found.steps,
      count = Math.max(least, Math.round((reach - end) / tread)),
      each = (reach - end) / count,
      out: [number, number][] = [];
    for (let k = 0; k <= count; k += 1) {
      const y = (Math.min(reach, (k + 1) * each) / reach) * rise + up;
      out.push([k * each, y], [Math.min(reach, (k + 1) * each), y]);
    }
    return out;
  }
  return found.points.map(({ u, v, out = 0, along = 0, up = 0 }): [number, number] => [
    u * reach + out,
    (v + along / reach) * rise + up,
  ]);
};
