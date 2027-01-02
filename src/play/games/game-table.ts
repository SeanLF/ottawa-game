import { z } from "zod";
import type { Hand } from "../../base/contracts/hand.ts";
import { type Hands, handsSchema, moodName } from "../../base/core/world-state-schema.ts";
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
const wave = z.strictObject({
  says: z.string(),
  together: z.number().int().positive(),
  every: z.number().positive(),
  sorts: z.record(z.string(), z.number().int().positive()),
});
const row = z.strictObject({
  mood: moodName,
  says: z.string().min(1),
  clock: z.enum(["own", "city"]),
  resumes: z.boolean(),
  hands: handsSchema,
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
export const mayUse = (offered: Hands, hand: Hand): boolean =>
  offered === "all" || (offered === "none" ? hand === "empty" : offered.includes(hand));
export const roundHand = (
  offered: Hands | null,
  hand: Hand,
  kept: Hand | null = null,
): { hand: Hand; kept: Hand | null } => {
  if (offered === null) return { hand: kept ?? hand, kept: null };
  let next = hand;
  if (!mayUse(offered, hand))
    next =
      offered === "none" ? "empty" : offered === "all" ? hand : (offered.find((one) => one !== "empty") ?? "empty");
  return { hand: next, kept: kept ?? hand };
};
export const register = z.record(z.string(), row).parse(table) as Record<Game, Row>;
