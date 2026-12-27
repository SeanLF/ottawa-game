import { z } from "zod";
import rows from "./clips.json" with { type: "json" };

const PARTS = ["shot", "out", "in", "slide", "empty"] as const;
const clip = z.strictObject({
  is: z.enum(PARTS),
  from: z.string(),
  at: z.number().min(0),
  long: z.number().min(0.1).max(3),
  loud: z.number().min(0).max(1),
});
export type Clip = z.infer<typeof clip>;
export type Spoken = Clip["is"];
/** One file for each weapon, with its recordings one after the other and silence between them. */
export const clips = z.record(z.string(), z.array(clip).min(1)).parse(rows);
export const GAP = 0.12;
/** Where in the file each recording lies: `clips-bake.ts` writes it in this order. */
export const cuts = (list: readonly Clip[]): Record<Spoken, [from: number, long: number][]> => {
  const out: Record<Spoken, [number, number][]> = { shot: [], out: [], in: [], slide: [], empty: [] };
  let at = GAP;
  for (const { is, long } of list) {
    out[is].push([at, long]);
    at += long + GAP;
  }
  return out;
};
