import { z } from "zod";
import { driverNameOf } from "../../base/contracts/vehicles.ts";
import { chance } from "../../base/core/hash-noise.ts";
import { CUTS, rowOf } from "../../life/people/clothes.ts";
import wardrobe from "../../life/people/wardrobe.json" with { type: "json" };
import raw from "./drivers.json" with { type: "json" };

const colour = z.string().regex(/^#[0-9a-f]{6}$/),
  share = z.number().positive();
const phase = z.strictObject({
  act: z.enum(["startle", "jog", "fist", "shield", "flees", "stand", "phone", "films", "pulls"]),
  lasts: share,
  pace: share.optional(),
});
export type Phase = z.infer<typeof phase>;
export const table = z
  .strictObject({
    clothes: z.record(
      z.string(),
      z.strictObject({
        bodies: z.array(z.string()).min(1),
        suit: z.string(),
        as: z.string().optional(),
        cut: z.enum(CUTS),
        coat: colour,
        second: colour,
        leather: colour,
        hat: z.boolean().optional(),
        gloves: z.boolean().optional(),
        winter: z.string().optional(),
      }),
    ),
    tempers: z.record(z.string(), z.array(phase).min(1)),
    who: z.record(
      z.string(),
      z.strictObject({
        clothes: z.string().optional(),
        takes: z.record(z.string(), share),
        along: z.number().min(0).max(1),
        lines: z.array(z.string()).min(1),
        officer: z.literal(true).optional(),
      }),
    ),
    hits: z.strictObject({ why: z.string(), anyone: z.array(z.string()).min(1), officer: z.array(z.string()).min(1) }),
    pull: z.strictObject({ reach: share, slow: share, holds: share }),
  })
  .parse(raw);
export type Who = (typeof table.who)[string];
export const people = Object.keys(wardrobe.people).filter((id) => id.includes("Adult") && !rowOf(id).spared);
export const whoOf = (model: string): Who => table.who[driverNameOf(model) ?? "anyone"];
const pick = (own: number, k: number, all: readonly string[]): string => all[Math.floor(chance(own, k) * all.length)];
export const driverOf = (model: string, own: number, cold: boolean): { body: string; clothes: string | null } => {
  const { clothes } = whoOf(model);
  if (!clothes) return { body: pick(own, 31, people), clothes: null };
  const name = cold ? (table.clothes[clothes].winter ?? clothes) : clothes;
  return { body: pick(own, 31, table.clothes[name].bodies), clothes: name };
};
export const alongOf = (model: string, own: number): string | null => {
  const { body } = driverOf(model, own, false);
  return !whoOf(model).clothes && chance(own, 32) < whoOf(model).along
    ? pick(
        own,
        33,
        people.filter((id) => id !== body),
      )
    : null;
};
export const mateOf = (model: string, own: number, cold: boolean): { body: string; clothes: string } | null => {
  const { body, clothes } = driverOf(model, own, cold),
    others = clothes ? table.clothes[clothes].bodies.filter((id) => id !== body) : [];
  return clothes && chance(own, 32) < whoOf(model).along ? { body: pick(own, 33, others), clothes } : null;
};
export const temperOf = (who: Who, own: number): string => {
  const all = Object.entries(who.takes);
  let left = chance(own, 34) * all.reduce((sum, [, weight]) => sum + weight, 0);
  return (all.find(([, weight]) => (left -= weight) < 0) ?? all[all.length - 1])[0];
};
export const moans = (who: Who, own: number, ride: string): string =>
  pick(own, 36, table.hits[who.officer ? "officer" : "anyone"]).replace("{ride}", ride);
export const lineOf = (who: Who, own: number, ride: string): string => pick(own, 35, who.lines).replace("{ride}", ride);
