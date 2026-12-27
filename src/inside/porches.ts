import type { Through } from "../through/open.ts";
import { type Blueprint, type Box, cornersOf, doorsOf, placed } from "./blueprint.ts";
import type { Point } from "./plan.ts";

/** What a hall knows better than the map about the way that leads through its house: the room before its door, the pillars and the walls. */
export type Porch = Omit<Through, "ways" | "kind" | "whole" | "roof">;
const DOWN = 0.5,
  /** How far outside the house nobody meets its wall. */ OUT = 1.2,
  /** The wall with the door keeps its own ground. */ WALL = 0.05;
/** The room under a house from which one comes to its door, in the form of the ways that lead through houses. */
export const porchOf = (h: Pick<Blueprint, "at" | "facing" | "street" | "door" | "gates" | "under">): Porch | null => {
  if (!h.under) return null;
  const { page } = placed(h),
    { house, lid, rim, piers } = h.under,
    z = h.street + lid,
    holes = doorsOf(h)
      .filter((d) => d.turn === 90 && Math.abs(d.at[1]) < WALL)
      .map((d) => ({ from: d.at[0] - d.open, to: d.at[0] + d.open, high: d.high }))
      .sort((a, b) => b.to - a.to),
    front = Math.min(...rim.map(([, y]) => y)),
    [left, mouth] = rim,
    [end, right] = rim.slice(-2);
  const ring = (line: readonly Point[]): number[] => [...line, line[0]].flatMap(page),
    run = (line: readonly Point[], low = h.street - DOWN): number[] => line.flatMap((p) => [...page(p), 0, 0, low, z]);
  return {
    house,
    z,
    floor: h.street,
    posts: [],
    lamps: [],
    room: [ring(rim)],
    open: [
      ring(rim.map(([x, y]): Point => (y > -WALL ? [x, -WALL] : [x + Math.sign(x) * OUT, y === front ? y - OUT : y]))),
    ],
    walls: [
      ...piers.map((b) => {
        const c = cornersOf(b as Box).reverse();
        return run([...c, c[0]]);
      }),
      run([end, right, [holes[0].to, 0]]),
      ...holes.map(({ from, to, high }) =>
        run(
          [
            [to, 0],
            [from, 0],
          ],
          h.street + high,
        ),
      ),
      ...holes.slice(1).map(({ to }, k) =>
        run([
          [holes[k].from, 0],
          [to, 0],
        ]),
      ),
      run([[holes[holes.length - 1].from, 0], left, mouth]),
    ],
  };
};
