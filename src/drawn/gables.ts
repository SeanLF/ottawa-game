import type { Wall } from "../design/compose.ts";
import gables from "./gables.json" with { type: "json" };

export interface Picture {
  id: string;
  shape: number;
  at: [u: number, v: number, wide: number, high: number];
}
/** A whole gable of boards, `long` by `tall` metres from its foot at x, y, z, with a picture on it: `rect` is left, bottom, width and height in metres of the wall. */
export interface Mural {
  x: number;
  y: number;
  z: number;
  turn: number;
  long: number;
  tall: number;
  rect: [number, number, number, number];
  at: [number, number, number, number];
}
const SAME = 0.7,
  SIDE = 0.3,
  GIVE = 1.13,
  SUNK = 0.4,
  FOOT = 0.45,
  HEAD = 0.45,
  OUT = 0.07,
  TALLEST = 13,
  SLIM = 0.52,
  LEAST = 3.5,
  KEEP_LOW = 0.35;
type Row = [x: number, y: number, picture: string];
/** The neighbours painted this wall: then it has no bays. A wall is known by the middle of its foot, because its number changes when the blocks are built again. */
export const paintingOn = (
  { ax, ay, bx, by, from }: Pick<Wall, "ax" | "ay" | "bx" | "by" | "from">,
  rows = gables as Row[],
): string | null =>
  from > 0.5 ? null : (rows.find(([x, y]) => Math.hypot(x - (ax + bx) / 2, y - (ay + by) / 2) < SAME)?.[2] ?? null);
/** The painting on its wall: as large as the wall allows, in the format that suits it best, stretched by an eighth at most and then cut to fit. */
export const muralOn = (
  wall: Pick<Wall, "ax" | "ay" | "bx" | "by" | "from" | "to" | "base">,
  id: string,
  ground: number,
  pictures: readonly Picture[],
): Mural | null => {
  const { ax, ay, bx, by, to, base } = wall,
    long = Math.hypot(bx - ax, by - ay),
    dx = (bx - ax) / long,
    dy = (by - ay) / long,
    wide = long - 2 * SIDE,
    foot = Math.max(base, ground) + FOOT,
    high = Math.min(base + to - HEAD - foot, TALLEST, wide / SLIM),
    shape = wide / high;
  const own = pictures
    .filter((p) => p.id === id)
    .sort((a, b) => Math.abs(Math.log(a.shape / shape)) - Math.abs(Math.log(b.shape / shape)))[0];
  if (!own || high < LEAST) return null;
  const [u, v, w, h] = own.at,
    give = Math.max(1 / GIVE, Math.min(GIVE, shape / own.shape)),
    part = Math.min(1, shape / (own.shape * give)),
    tall = Math.min(1, (own.shape * give) / shape),
    z = base - SUNK;
  return {
    x: (ax + bx) / 2 + dy * OUT,
    y: (ay + by) / 2 - dx * OUT,
    z,
    turn: Math.atan2(dy, dx),
    long,
    tall: base + to - z,
    rect: [SIDE, foot - z, wide, high],
    at: [u + (w * (1 - part)) / 2, v + h * (1 - tall) * KEEP_LOW, w * part, h * tall],
  };
};
