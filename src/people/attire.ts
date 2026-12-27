import { z } from "zod";
import raw from "./attire.json" with { type: "json" };
import { type CUTS, rowOf, WORN } from "./clothes.ts";
import type { Member } from "./habits.ts";
import type { Dress } from "./suits.ts";

const share = z.number().min(0).max(1),
  colour = z
    .string()
    .regex(/^#[0-9a-f]{6}$/)
    .transform((c) => Number.parseInt(c.slice(1), 16));
/** Passers-by in a sari, a kurta or a turban. */
export const table = z
  .strictObject({
    why: z.string(),
    share,
    coat: share,
    boots: colour,
    people: z
      .array(
        z.strictObject({
          body: z.string(),
          model: z.string(),
          coat: colour,
          scarf: colour,
          /** What they put on with the coat, besides gloves. */ cold: z.enum(["scarf", "none"]),
          who: z.record(z.string(), z.string()),
        }),
      )
      .min(1),
  })
  .parse(raw);
/** What they have on at this chill: light things, or their coat. Its cut is in their row of the wardrobe. */
export const attired = (chill: number): Dress[] =>
  table.people.map(({ body, model, coat, scarf, cold }) => {
    const sheet = `${body}-${model}`,
      cut = rowOf(`${body}-${model}`).cut as (typeof CUTS)[number];
    return chill >= table.coat
      ? {
          body,
          model: `${model}-coat`,
          sheet,
          cut,
          wear: [coat, scarf, table.boots, WORN.gloves + WORN.boots + (cold === "scarf" ? WORN.scarf : 0)],
        }
      : { body, model, sheet, cut, wear: [0, 0, 0, 0] };
  });
/** Whether somebody of a party can be one of them: grown, and only walking or standing there. */
export const passes = ({ as, act, pack }: Pick<Member, "as" | "act" | "pack">): boolean =>
  (as === "adult" || as === "plain") && (act === "walk" || act === "stand") && !pack;
