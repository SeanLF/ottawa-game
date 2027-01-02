import { z } from "zod";
import patterns from "./paving-patterns.json" with { type: "json" };

export type Pattern = keyof typeof patterns;
const SURFACES = ["road", "gutter", "walk", "square", "verge"] as const;
export type Surface = (typeof SURFACES)[number];
const says = z.string().min(1),
  spot = z.tuple([z.number(), z.number()]);
const LAID = ["fans", "herringbone", "flags", "cobbles"] as const,
  floor = z.strictObject({
    road: z.enum(LAID),
    walk: z.enum(LAID),
    cycle: z.strictObject({ laid: z.enum(LAID), tint: z.tuple([z.number(), z.number(), z.number()]) }),
    shade: z.tuple([z.number().positive(), z.number().positive()]),
  });
export type Floor = z.infer<typeof floor>;
export const plan = z
  .strictObject({
    ground: z.enum(["roads", "mask"]).default("roads"),
    floor: floor.optional(),
    districts: z.record(says, z.array(spot).min(3)),
    rows: z.array(
      z.strictObject({
        district: says,
        surface: z.enum(SURFACES),
        pattern: z.enum(Object.keys(patterns) as [Pattern, ...Pattern[]]),
      }),
    ),
    edge: z
      .strictObject({ pattern: z.enum(Object.keys(patterns) as [Pattern, ...Pattern[]]), wide: z.number().positive() })
      .optional(),
  })
  .refine(
    ({ districts, rows }) => rows.every((r) => r.district in districts),
    "every row names a district of the plan",
  );
export type Plan = z.infer<typeof plan>;
