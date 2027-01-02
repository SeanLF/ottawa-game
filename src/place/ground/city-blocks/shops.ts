import { z } from "zod";
import type { Sign } from "../../buildings/building-models/shop-signs.ts";
import table from "./shops.json" with { type: "json" };

const point = z.tuple([z.number(), z.number()]);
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
export const huts = (signs: readonly Sign[]): Sign[] =>
  signs.flatMap((sign): Sign[] => {
    const move = moveOf(sign),
      [, , , , ...rest] = sign;
    return move?.stall && move.front ? [[...move.front, ...rest] as Sign] : [];
  });
export const hatches: readonly Sign[] = moves.flatMap((m): Sign[] =>
  m.stall && m.front ? [[...m.front, 0, 0, m.name, ""]] : [],
);
