import { z } from "zod";
import { CUTS, rowOf, toss } from "../people/clothes.ts";
import wardrobe from "../people/wardrobe.json" with { type: "json" };
import raw from "./drivers.json" with { type: "json" };

const colour = z.string().regex(/^#[0-9a-f]{6}$/),
  share = z.number().positive();
const phase = z.strictObject({
  act: z.enum(["startle", "jog", "fist", "shield", "flees", "stand", "phone", "films", "pulls"]),
  lasts: share,
  pace: share.optional(),
});
export type Phase = z.infer<typeof phase>;
/** Who sits in which ride, what they wear, and how they take it when it is taken from them. */
export const table = z
  .strictObject({
    clothes: z.record(
      z.string(),
      z.strictObject({
        bodies: z.array(z.string()).min(1),
        suit: z.string(),
        /** The name of this trade, when others wear the same model in other colours. */ as: z.string().optional(),
        cut: z.enum(CUTS),
        coat: colour,
        second: colour,
        leather: colour,
        hat: z.boolean().optional(),
        gloves: z.boolean().optional(),
        /** What they wear instead when people wear coats. */ winter: z.string().optional(),
      }),
    ),
    tempers: z.record(z.string(), z.array(phase).min(1)),
    who: z.record(
      z.string(),
      z.strictObject({
        /** None: what everybody wears. */ clothes: z.string().optional(),
        /** How they take it, by weight. */ takes: z.record(z.string(), share),
        /** How often somebody sits beside the driver: a colleague, when they wear the clothes of a trade. */ along: z
          .number()
          .min(0)
          .max(1),
        lines: z.array(z.string()).min(1),
        /** Comes after him once it is called in. */ officer: z.literal(true).optional(),
      }),
    ),
    hits: z.strictObject({ why: z.string(), anyone: z.array(z.string()).min(1), officer: z.array(z.string()).min(1) }),
    drives: z.record(z.string(), z.string()),
    pull: z.strictObject({ reach: share, slow: share, holds: share }),
  })
  .parse(raw);
export type Who = (typeof table.who)[string];
/** Grown people who may sit in a ride that he takes. Nobody in religious dress is among them. */
export const people = Object.keys(wardrobe.people).filter((id) => id.includes("Adult") && !rowOf(id).spared);
export const whoOf = (model: string): Who => table.who[table.drives[model] ?? "anyone"];
const pick = (own: number, k: number, all: readonly string[]): string => all[Math.floor(toss(own, k) * all.length)];
/** The one who drives this very ride, always the same: a body and a set of clothes, or only a body in clothes of its own. */
export const driverOf = (model: string, own: number, cold: boolean): { body: string; clothes: string | null } => {
  const { clothes } = whoOf(model);
  if (!clothes) return { body: pick(own, 31, people), clothes: null };
  const name = cold ? (table.clothes[clothes].winter ?? clothes) : clothes;
  return { body: pick(own, 31, table.clothes[name].bodies), clothes: name };
};
/** Somebody who sits beside the driver of this ride, or nobody. */
export const alongOf = (model: string, own: number): string | null => {
  const { body } = driverOf(model, own, false);
  return !whoOf(model).clothes && toss(own, 32) < whoOf(model).along
    ? pick(
        own,
        33,
        people.filter((id) => id !== body),
      )
    : null;
};
/** The colleague of a driver in the clothes of a trade. */
export const mateOf = (model: string, own: number, cold: boolean): { body: string; clothes: string } | null => {
  const { body, clothes } = driverOf(model, own, cold),
    others = clothes ? table.clothes[clothes].bodies.filter((id) => id !== body) : [];
  return clothes && toss(own, 32) < whoOf(model).along ? { body: pick(own, 33, others), clothes } : null;
};
/** How this person takes it. */
export const temperOf = (who: Who, own: number): string => {
  const all = Object.entries(who.takes);
  let left = toss(own, 34) * all.reduce((sum, [, weight]) => sum + weight, 0);
  return (all.find(([, weight]) => (left -= weight) < 0) ?? all[all.length - 1])[0];
};
/** What he says about a dent. */
export const moans = (who: Who, own: number, ride: string): string =>
  pick(own, 36, table.hits[who.officer ? "officer" : "anyone"]).replace("{ride}", ride);
export const lineOf = (who: Who, own: number, ride: string): string => pick(own, 35, who.lines).replace("{ride}", ride);
