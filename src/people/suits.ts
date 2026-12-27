import { z } from "zod";
import { CUTS, type Wear, WORN } from "./clothes.ts";
import raw from "./suits.json" with { type: "json" };

const colour = z.string().regex(/^#[0-9a-f]{6}$/),
  cut = z.enum(CUTS),
  worn = z.strictObject({ model: z.string(), cut });
/** Dark suits, and what is worn over them from the chill `coat` on. A tie as white as the shirt is none. */
export const table = z
  .strictObject({
    coat: z.number().min(0).max(1),
    suit: worn,
    winter: worn,
    people: z
      .array(
        z.strictObject({
          body: z.string(),
          suit: colour,
          tie: colour,
          coat: colour,
          scarf: colour,
          /** The cut of the coat there is for this body, when it is another one. */ cut: cut.optional(),
        }),
      )
      .min(3),
  })
  .parse(raw);
const ink = (c: string): number => Number.parseInt(c.slice(1), 16),
  SHOES = "#141416";
export interface Dress {
  body: string;
  model: string /** It has a sheet of its own, named after body and model. */;
  sheet?: string;
  cut: (typeof CUTS)[number];
  wear: Wear;
}
export const dresses = (chill: number): Dress[] => {
  const cold = chill >= table.coat,
    { model, cut: usual } = cold ? table.winter : table.suit;
  return table.people.map((p) => ({
    body: p.body,
    model,
    cut: (cold ? p.cut : undefined) ?? usual,
    wear: cold
      ? [ink(p.coat), ink(p.scarf), ink(SHOES), WORN.scarf + WORN.boots]
      : [ink(p.suit), ink(p.tie), ink(p.suit), WORN.boots],
  }));
};
/** People in clothes of their own, those in suits when nobody else is named, dressed for the season on first need. */
export const suits = (
  hire: (body: string, model: string, coat: Pick<Dress, "cut" | "wear" | "sheet">) => Promise<string>,
  whom: (chill: number) => Dress[] = dresses,
) => {
  const ready = new Map<string, readonly string[] | null>();
  return {
    /** Who there is, by name, or `null` while they still dress. */
    of: (chill: number): readonly string[] | null => {
      const all = whom(chill),
        [{ model }] = all,
        had = ready.get(model);
      if (had !== undefined) return had;
      ready.set(model, null);
      Promise.all(all.map((d) => hire(d.body, d.model, d))).then(
        (ids) => {
          ready.set(model, ids);
        },
        (e: unknown) => {
          ready.delete(model);
          console.warn("no suits", String(e));
        },
      );
      return null;
    },
    fits: (id: string, chill: number): boolean => whom(chill).some((d) => id === `${d.body}-${d.model}`),
  };
};
