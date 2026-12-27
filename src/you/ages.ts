import { z } from "zod";
import raw from "./ages.json" with { type: "json" };
import type { Body } from "./costumes.ts";
import rows from "./parts.json" with { type: "json" };

export type Age = keyof typeof raw.ages;
const share = z.number().positive(),
  ids = z.array(z.string()).min(1);
const row = z.strictObject({
  says: z.string().min(1),
  size: share,
  slim: share,
  pace: share,
  hurry: share,
  hop: share,
  shape: z.strictObject({ head: share, legs: share, arms: share }).optional(),
  /** He waddles and has powers. */ tiny: z.literal(true).optional(),
  /** The colour of his hair when nothing else was chosen. */ hair: z
    .enum(Object.keys(rows.hairColours) as [keyof typeof rows.hairColours])
    .optional(),
  /** He walks as old people walk, and may have a cane. */ old: z.literal(true).optional(),
  /** A child, as in young.ts. */ young: z.literal(true).optional(),
  faces: z.strictObject({ man: ids, woman: ids }).optional(),
});
export type Years = z.infer<typeof row>;
export const ages = z.strictObject({ why: z.string(), ages: z.record(z.string(), row) }).parse(raw).ages as Record<
  Age,
  Years
>;
export const AGES = Object.keys(raw.ages) as [Age, ...Age[]];
/** The faces that a body can have at an age. */
export const facesAt = (age: Age, body: Body): readonly string[] => ages[age].faces?.[body] ?? rows.faces[body];
