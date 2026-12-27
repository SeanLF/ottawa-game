import type { Group, Paving } from "./places.ts";

export interface Lantern {
  x: number;
  y: number;
  up: number;
  hue: number;
  luck: number;
}
const HUES = 5;
const EDGE = -0.32,
  STEP = 1.15,
  WALK = 5,
  TALL = 0.2,
  PILE = 0.115;
const uphill = (stone: Paving["stone"], x: number, y: number): [number, number] => {
  const e = 0.4,
    a = stone(x + e, y) - stone(x - e, y),
    b = stone(x, y + e) - stone(x, y - e),
    l = Math.hypot(a, b) || 1;
  return [a / l, b / l];
};
/** Ice lanterns the children froze in buckets: a row along the edge of the path, and a small pile of four behind the last one that has room. */
export const lanternsOf = ({ x, y, rank }: Pick<Group, "x" | "y" | "rank">, { stone, free }: Paving): Lantern[] => {
  const luck = (k: number) => (rank * 6991 * (k + 1)) % 1,
    out: Lantern[] = [],
    [gx, gy] = uphill(stone, x, y),
    many = 3 + Math.floor(luck(1) * 3);
  for (let k = -many; k <= many; k += 1) {
    let px = x - gy * k * STEP * (0.9 + 0.2 * luck(k + 20)),
      py = y + gx * k * STEP * (0.9 + 0.2 * luck(k + 20)),
      gone = 0;
    for (let n = 0; n < WALK; n += 1) {
      const [a, b] = uphill(stone, px, py),
        d = Math.max(-1.5, Math.min(1.5, EDGE - stone(px, py)));
      px += a * d;
      py += b * d;
      gone += Math.abs(d);
    }
    if (
      Math.abs(stone(px, py) - EDGE) > 0.12 ||
      gone > 6 ||
      !free(px, py, 0.15) ||
      out.some((o) => Math.hypot(o.x - px, o.y - py) < 0.6)
    )
      continue;
    out.push({ x: px, y: py, up: 0, hue: Math.floor(luck(k + 40) * HUES), luck: luck(k + 60) });
  }
  if (out.length < 3) return [];
  const behind = (l: Lantern) => {
      const [a, b] = uphill(stone, l.x, l.y);
      return { x: l.x - a * 0.5, y: l.y - b * 0.5 };
    },
    end = out
      .map(behind)
      .reverse()
      .find((q) => free(q.x, q.y, 0.45));
  if (!end) return out;
  for (const [p, q, up] of [
    [-1, 0, 0],
    [0.5, 0.87, 0],
    [0.5, -0.87, 0],
    [0, 0, TALL],
  ])
    out.push({
      x: end.x + p * PILE,
      y: end.y + q * PILE,
      up,
      hue: Math.floor(luck(p * 7 + q * 3 + up + 80) * HUES),
      luck: luck(up * 9 + p + 90),
    });
  return out;
};
