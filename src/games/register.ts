import { z } from "zod";
import table from "./games.json" with { type: "json" };

const metres = z.number().positive();
const places = z.strictObject({ memorial: metres, sample: metres, separation: metres, routeCell: metres });
export const placeRules = places.parse(table.zombies.places);

const kind = z.strictObject({
  bitten: z.boolean(),
  hit: z.enum(["falls", "cured"]),
  shot: z.enum(["hurt", "spared"]),
  pace: z.number().positive(),
  reach: z.number().positive(),
});
/** One sort of undead: how it walks and how many of it do so, its pace, how much faster the last metres go, how many hits it takes, what a hit in the head counts, and how hard it throws him back. `calls`: it screams and draws the others from so far, and `brings` more. */
const sort = z.strictObject({
  says: z.string().min(1),
  one: z.string().min(1),
  acts: z.record(z.string(), z.number().positive()),
  pace: z.number().positive(),
  rushes: z.number().positive(),
  holds: z.number().positive(),
  head: z.number().positive(),
  size: z.number().positive(),
  shoves: z.number().positive(),
  calls: z.number().positive().optional(),
  brings: z.number().int().positive().optional(),
});
/** One wave: what it says when it begins, how many may be there at once, the seconds from one to the next, and how many of each sort come. */
const wave = z.strictObject({
  says: z.string(),
  together: z.number().int().positive(),
  every: z.number().positive(),
  sorts: z.record(z.string(), z.number().int().positive()),
});
const row = z.strictObject({
  says: z.string().min(1),
  clock: z.enum(["own", "city"]),
  resumes: z.boolean(),
  hands: z.enum(["none", "all"]),
  findsGuns: z.boolean(),
  needs: z.array(z.enum(["halls", "animals"])),
  numbers: z.record(z.string(), z.number()),
  places: places.optional(),
  sorts: z.record(z.string(), sort).optional(),
  waves: z.array(wave).min(1).optional(),
  kinds: z.record(z.string(), kind).optional(),
});
export type Kind = z.infer<typeof kind>;
export type Sort = z.infer<typeof sort>;
export type Wave = z.infer<typeof wave>;
export type Game = keyof typeof table;
export type Row = z.infer<typeof row>;
export const register = z.record(z.string(), row).parse(table) as Record<Game, Row>;
