import type { Through } from "../through/open.ts";
import { type Blueprint, type Box, cornersOf, doorsOf, placed } from "./blueprint.ts";
import type { Point } from "./plan.ts";
import type { Porch } from "./porches.ts";

const DOWN = 0.5,
  /** How far outside its roof nobody meets a wall. */ OUT = 1.2,
  SAME = 0.02;
type House = Pick<Blueprint, "at" | "facing" | "street" | "door" | "gates" | "canopy">;
/** The outline of the house on the ground, with a recess before each door: from the front left corner round to the right. */
export const bodyOf = (h: House): Point[] => {
  if (!h.canopy) return [];
  const {
      body: [x0, y0, x1, y1],
    } = h.canopy,
    { recess } = h.canopy,
    sides = [
      [[x0, y0], [x1, y0], 90],
      [[x1, y0], [x1, y1], 180],
      [[x1, y1], [x0, y1], 270],
      [[x0, y1], [x0, y0], 0],
    ] as const;
  return sides.flatMap(([[ax, ay], [bx, by], turn]): Point[] => {
    const ux = Math.sign(bx - ax),
      uy = Math.sign(by - ay),
      along = ([x, y]: Point): number => (x - ax) * ux + (y - ay) * uy,
      on = (s: number): Point => [ax + ux * s, ay + uy * s];
    const doors = doorsOf(h)
      .filter((d) => d.turn === turn)
      .toSorted((p, q) => along(p.at) - along(q.at));
    return [
      [ax, ay],
      ...doors.flatMap(({ at, open }): Point[] => {
        const s = along(at),
          wide = open + recess[turn % 180 ? 0 : 1],
          a = on(s - wide),
          b = on(s + wide),
          deep: Point = ux ? [0, at[1] - ay] : [at[0] - ax, 0];
        return [a, [a[0] + deep[0], a[1] + deep[1]], [b[0] + deep[0], b[1] + deep[1]], b];
      }),
    ];
  });
};
/** A house whose map outline is that of the roof round it: under that roof he walks up to its real walls, and the doors in them are open. */
export const canopyOf = (h: House): Porch | null => {
  if (!h.canopy) return null;
  const { page } = placed(h),
    {
      house,
      lid,
      eaves: [x0, y0, x1, y1],
    } = h.canopy,
    body = bodyOf(h),
    z = h.street + lid;
  const ring = (line: readonly Point[]): number[] => [...line, line[0]].flatMap(page),
    run = (line: readonly Point[], low = h.street - DOWN): number[] => line.flatMap((p) => [...page(p), 0, 0, low, z]);
  const walls: Through["walls"] = body.flatMap((a, k) => {
    const b = body[(k + 1) % body.length],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      u: Point = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
      on = (s: number): Point => [a[0] + u[0] * s, a[1] + u[1] * s];
    const door = doorsOf(h).find(({ at: [x, y] }) => {
      const s = (x - a[0]) * u[0] + (y - a[1]) * u[1],
        p = on(s);
      return s > 0 && s < long && Math.hypot(p[0] - x, p[1] - y) < SAME;
    });
    if (!door) return [run([a, b])];
    const s = (door.at[0] - a[0]) * u[0] + (door.at[1] - a[1]) * u[1];
    return [
      run([a, on(s - door.open)]),
      run([on(s - door.open), on(s + door.open)], h.street + door.high),
      run([on(s + door.open), b]),
    ];
  });
  const wide = (o: number): Point[] => cornersOf([x0 - o, y0 - o, x1 + o, y1 + o] as Box);
  return {
    house,
    z,
    floor: h.street,
    posts: [],
    lamps: [],
    room: [ring(wide(0)), ring(body)],
    open: [ring(wide(OUT)), ring(body)],
    walls,
  };
};
