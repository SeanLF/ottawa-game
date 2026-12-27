import { z } from "zod";
import raw from "./teams.json" with { type: "json" };

/** How a horse stands before a carriage. Metres from the hind axle, `floor` is the height under the driver's feet, `at` the places on the seat from right to left of the middle, `pace` a share of the ordinary trot, `alone` how often only the driver sits there. A cart without a horse `tips` over its `axle`. */
export interface Drawn {
  horse: number;
  pin: number | null;
  floor: number;
  seat: number;
  at: number[];
  pace: number;
  alone?: number;
  tips?: number;
  axle?: number /** To the left of the middle, for a pair. */;
  aside?: number;
}
const colour = z.string().regex(/^#[0-9a-f]{6}$/),
  part = z.number().min(0).max(1);
export const rules = z
  .strictObject({
    hides: z.array(z.strictObject({ coat: colour, mane: colour, points: part, share: z.number().positive() })).min(1),
    tack: colour,
    turns: z.number().positive(),
    eases: z.number().positive(),
    /** Seconds from one gait to the next. */ blend: z.number().positive(),
    snow: part,
  })
  .parse(raw);
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** How far the horse stands turned against the carriage, from where it wants to be and where the carriage points: never more than the shafts allow. */
export const hitch = (had: number, face: number, x: number, y: number, dt: number): number => {
  const want = Math.max(-rules.turns, Math.min(rules.turns, wrap(Math.atan2(y, x) - face)));
  return had + (want - had) * Math.min(1, dt * rules.eases);
};
/** The kinds come in pairs, on wheels and on runners. */
export const footed = (kind: number, snow: number): number => kind - (kind % 2) + Number(snow > rules.snow);
export const hideAt = (toss: number): (typeof rules.hides)[number] => {
  let left = toss * rules.hides.reduce((a, h) => a + h.share, 0);
  return rules.hides.find((h) => (left -= h.share) <= 0) ?? rules.hides[0];
};
