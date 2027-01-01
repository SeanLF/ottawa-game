import { z } from "zod";
import raw from "./teams.json" with { type: "json" };

export interface Drawn {
  horse: number;
  pin: number | null;
  floor: number;
  seat: number;
  at: number[];
  pace: number;
  alone?: number;
  tips?: number;
  axle?: number;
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
    blend: z.number().positive(),
    snow: part,
    crown: z.number().positive(),
  })
  .parse(raw);
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export const hitch = (had: number, face: number, x: number, y: number, dt: number): number => {
  const want = Math.max(-rules.turns, Math.min(rules.turns, wrap(Math.atan2(y, x) - face)));
  return had + (want - had) * Math.min(1, dt * rules.eases);
};
export const footed = (kind: number, snow: number): number => kind - (kind % 2) + Number(snow > rules.snow);
export const hideAt = (toss: number): (typeof rules.hides)[number] => {
  let left = toss * rules.hides.reduce((a, h) => a + h.share, 0);
  return rules.hides.find((h) => (left -= h.share) <= 0) ?? rules.hides[0];
};
