import { z } from "zod";
import patterns from "./patterns.json" with { type: "json" };

export type Pattern = keyof typeof patterns;
export const SURFACES = ["road", "gutter", "walk", "square", "verge"] as const;
export type Surface = (typeof SURFACES)[number];
const says = z.string().min(1),
  spot = z.tuple([z.number(), z.number()]);
/** How a city's streets are paved: named rings of metres, and for each surface in one of them a pattern. The first row that fits wins. */
export const plan = z
  .strictObject({
    districts: z.record(says, z.array(spot).min(3)),
    rows: z
      .array(
        z.strictObject({
          district: says,
          surface: z.enum(SURFACES),
          pattern: z.enum(Object.keys(patterns) as [Pattern, ...Pattern[]]),
        }),
      )
      .min(1),
  })
  .refine(
    ({ districts, rows }) => rows.every((r) => r.district in districts),
    "every row names a district of the plan",
  );
export type Plan = z.infer<typeof plan>;
