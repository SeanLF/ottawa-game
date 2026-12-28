import { z } from "zod";
import rawLies from "./lies.json" with { type: "json" };
import rawSurfaces from "./surfaces.json" with { type: "json" };

const lie = z.strictObject({
  snow: z.number().min(0),
  swept: z.boolean(),
  rain: z.boolean(),
});
export type Lie = z.infer<typeof lie>;
const lies: Record<keyof typeof rawLies, Lie> = z.record(z.string(), lie).parse(rawLies);
export type Lies = keyof typeof rawLies;
export const lieOf = (name: Lies): Lie => lies[name];

const lieNames = Object.keys(lies) as [Lies, ...Lies[]],
  snowKind = z.enum(["none", ...lieNames]);
export const surface = z
  .strictObject({
    rough: z.number().min(0).max(1),
    metal: z.number().min(0).max(1).optional(),
    coat: z.number().min(0).max(1).optional(),
    worn: z.boolean().optional(),
    scan: z.enum(["brick", "stone", "concrete", "wood"]).optional(),
    snow: snowKind,
    rain: z.boolean(),
    why: z.string().min(1).optional(),
  })
  .superRefine((row, ctx) => {
    if (row.metal !== undefined && row.metal !== 0 && row.metal !== 1 && !row.why)
      ctx.addIssue({ code: "custom", path: ["metal"], message: "metal is 0 or 1 unless why says why" });
  });
export type Row = z.infer<typeof surface>;
const surfaces: Record<keyof typeof rawSurfaces, Row> = z.record(z.string(), surface).parse(rawSurfaces);
export type Look = keyof typeof rawSurfaces;
export const rowOf = (look: Look): Row => surfaces[look];
export const surfaced = (row: Row): row is Row & { snow: Lies } => row.snow !== "none";
