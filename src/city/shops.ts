import { z } from "zod";
import type { Sign } from "../buildings/signs.ts";
import table from "./shops.json" with { type: "json" };

const point = z.tuple([z.number(), z.number()]);
/** A shop that the city data hangs on the wrong wall. `front` runs along the right one, with the street on its right hand, and is null for a shop that is not there at all. A `stall` is no house: its hut stands in furniture/works.json, and `front` is its hatch. `from` says how we know. */
const moves = z
  .array(
    z.strictObject({
      name: z.string().min(1),
      near: point,
      front: z.tuple([z.number(), z.number(), z.number(), z.number()]).nullable(),
      stall: z.literal(true).optional(),
      from: z.string().min(1),
    }),
  )
  .parse(table);
const REACH = 12;
const moveOf = ([ax, ay, bx, by, , , name]: Sign) =>
  moves.find((m) => m.name === name && Math.hypot((ax + bx) / 2 - m.near[0], (ay + by) / 2 - m.near[1]) < REACH);
export const corrected = (signs: readonly Sign[]): Sign[] =>
  signs.flatMap((sign): Sign[] => {
    const [, , , , ...rest] = sign,
      move = moveOf(sign);
    return !move ? [sign] : move.front && !move.stall ? [[...move.front, ...rest] as Sign] : [];
  });
/** The shops of the block that sell out of a hut of their own, each at its hatch: no wall has their sign, and who stands before it can still buy. */
export const huts = (signs: readonly Sign[]): Sign[] =>
  signs.flatMap((sign): Sign[] => {
    const move = moveOf(sign),
      [, , , , ...rest] = sign;
    return move?.stall && move.front ? [[...move.front, ...rest] as Sign] : [];
  });
/** The same hatches for those who queue. */
export const hatches: readonly Sign[] = moves.flatMap((m): Sign[] =>
  m.stall && m.front ? [[...m.front, 0, 0, m.name, ""]] : [],
);
