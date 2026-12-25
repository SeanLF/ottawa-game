import { z } from "zod";
import type { Sign } from "../signs.ts";
import table from "./shops.json" with { type: "json" };

const point = z.tuple([z.number(), z.number()]);
/** A shop that the city data hangs on the wrong wall. `front` runs along the right one, with the street on its right hand. `from` says how we know. */
const moves = z.array(z.strictObject({ name: z.string().min(1), near: point, front: z.tuple([z.number(), z.number(), z.number(), z.number()]), from: z.string().min(1) })).parse(table);
const REACH = 12;
export const corrected = (signs: readonly Sign[]): Sign[] => signs.map((sign) => {
  const [ax, ay, bx, by, ...rest] = sign, move = moves.find((m) => m.name === sign[6] && Math.hypot((ax + bx) / 2 - m.near[0], (ay + by) / 2 - m.near[1]) < REACH);
  return move ? [...move.front, ...rest] as Sign : sign;
});
