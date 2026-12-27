import { atOnce } from "./bites.ts";
import { boxOf } from "./grove.ts";
import { on, type Plan, type Point, type Story } from "./plan.ts";

interface Slat {
  x: number;
  y: number;
  ux: number;
  uy: number;
  open: boolean;
}
export interface Ceiling {
  slats: Slat[];
  lamps: Point[];
}
const STEP = 0.62,
  HALF = 1.9,
  APART = 2.3,
  RIM = 0.7;
/** The size of one field of the ceiling, with a lamp in its middle, and the direction in which the fields lie. */
export const FIELD = 4.8;
export const lie = (plan: Plan): number => {
  const [x, y] = boxOf(plan.outline[0]).along;
  return Math.atan2(y, x);
};
/** Where the timber band of a hall runs, and where the lamps beside it hang. Pauses often. */
export const ceilingOf = function* (s: Story, plan: Plan): Generator<"more", Ceiling> {
  const slats: Slat[] = [],
    lamps: Point[] = [],
    turn = lie(plan),
    c = Math.cos(turn),
    q = Math.sin(turn),
    rim = s.over.flatMap((p) => p.outer),
    as = rim.map(([x, y]) => (x * c + y * q) / FIELD),
    bs = rim.map(([x, y]) => (y * c - x * q) / FIELD),
    hall = (x: number, y: number) => on(s.over, x, y) && !s.rooms.some((r) => on(r.floor, x, y)),
    stairs = (x: number, y: number) =>
      plan.ramps.some(
        (r) =>
          r.levels[1] === s.level + 1 &&
          Math.hypot((r.low[0] + r.high[0]) / 2 - x, (r.low[1] + r.high[1]) / 2 - y) < 5.5,
      );
  for (const [kind, , , , ...way] of s.ways) {
    if (kind !== 1) continue;
    const others = slats.length;
    for (let k = 2; k < way.length; k += 2) {
      const ax = way[k - 2],
        ay = way[k - 1],
        long = Math.hypot(way[k] - ax, way[k + 1] - ay),
        ux = (way[k] - ax) / (long || 1),
        uy = (way[k + 1] - ay) / (long || 1);
      for (let d = 0; d < long; d += STEP) {
        const x = ax + ux * d,
          y = ay + uy * d;
        const open = [-HALF - 0.4, 0, HALF + 0.4].every((q) => hall(x + uy * q, y - ux * q)) && !stairs(x, y);
        if (open && slats.slice(0, others).every((o) => Math.hypot(o.x - x, o.y - y) > APART))
          slats.push({ x, y, ux, uy, open });
        yield "more";
      }
    }
  }
  for (let i = Math.floor(Math.min(...as)); i <= Math.max(...as); i += 1)
    for (let j = Math.floor(Math.min(...bs)); j <= Math.max(...bs); j += 1) {
      const a = (i + 0.5) * FIELD,
        b = (j + 0.5) * FIELD,
        x = a * c - b * q,
        y = a * q + b * c;
      if (
        [
          [0, 0],
          [RIM, 0],
          [-RIM, 0],
          [0, RIM],
          [0, -RIM],
        ].every(([u, v]) => hall(x + u, y + v)) &&
        !stairs(x, y)
      )
        lamps.push([x, y]);
      yield "more";
    }
  return {
    slats,
    lamps: lamps.filter(([x, y]) =>
      slats.every(
        (o) =>
          Math.abs((x - o.x) * o.uy - (y - o.y) * o.ux) > HALF + 0.35 ||
          Math.abs((x - o.x) * o.ux + (y - o.y) * o.uy) > 0.7,
      ),
    ),
  };
};
export const ceiling = (...of: Parameters<typeof ceilingOf>): Ceiling => atOnce(ceilingOf(...of));
export const BAND = { half: HALF, step: STEP };
