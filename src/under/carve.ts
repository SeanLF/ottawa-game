import type { Opening } from "./dig.ts";

type Point = readonly [x: number, y: number];
const SIDE = 128,
  STEP = 2,
  CELLS = SIDE / STEP,
  LEAST = 1e-3;
const area = (p: readonly Point[]): number =>
  p.reduce((sum, [x, y], k) => {
    const [u, v] = p[(k + 1) % p.length];
    return sum + (x * v - u * y) / 2;
  }, 0);
/** The part of a convex shape to the left (side 1) or to the right (side -1) of a line. */
const half = (p: readonly Point[], [ax, ay]: Point, [bx, by]: Point, side: 1 | -1): Point[] => {
  const off = ([x, y]: Point): number => side * ((bx - ax) * (y - ay) - (by - ay) * (x - ax));
  return p.flatMap((a, k): Point[] => {
    const b = p[(k + 1) % p.length],
      u = off(a),
      v = off(b),
      cut: Point[] =
        u > 0 !== v > 0 ? [[a[0] + ((b[0] - a[0]) * u) / (u - v), a[1] + ((b[1] - a[1]) * u) / (u - v)]] : [];
    return u > 0 ? [a, ...cut] : cut;
  });
};
/** What is left of a convex shape around a convex hole whose corners run anticlockwise, in convex pieces; null when the hole misses it. */
export const around = (shape: readonly Point[], hole: readonly Point[]): Point[][] | null => {
  const out: Point[][] = [];
  let rest: Point[] = [...shape];
  for (let k = 0; k < hole.length; k += 1) {
    const a = hole[k],
      b = hole[(k + 1) % hole.length],
      beside = half(rest, a, b, -1);
    if (area(beside) > LEAST) out.push(beside);
    rest = half(rest, a, b, 1);
    if (area(rest) < LEAST) return null;
  }
  return out;
};
const fan = (p: readonly Point[]): Point[][] => p.slice(2).map((c, k) => [p[0], p[k + 1], c]);
/** Opens the ground of the blocks under a convex hole, also where the city had opened it before. The city server does this for the ways of the map; this is for what the page adds. */
export const carve = (ground: Readonly<Record<string, Opening>>, hole: readonly Point[]): Record<string, Opening> => {
  const out = { ...ground },
    xs = hole.map((p) => p[0]),
    ys = hole.map((p) => p[1]),
    block = (v: number) => Math.floor(v / SIDE);
  for (let i = block(Math.min(...xs)); i <= block(Math.max(...xs)); i += 1)
    for (let j = block(Math.min(...ys)); j <= block(Math.max(...ys)); j += 1) {
      const mine = hole.map(([x, y]): Point => [x - i * SIDE, y - j * SIDE]),
        had = out[`${i},${j}`] ?? { gone: [], left: [] },
        gone = new Set(had.gone),
        left: number[] = [],
        within = (v: number) => Math.max(0, Math.min(CELLS - 1, Math.floor(v / STEP)));
      for (let k = 0; k < had.left.length; k += 6) {
        const tri = [0, 2, 4].map((c): Point => [had.left[k + c], had.left[k + c + 1]]);
        left.push(...(around(tri, mine)?.flatMap(fan) ?? [tri]).flat(2));
      }
      for (let b = within(Math.min(...mine.map((p) => p[1]))); b <= within(Math.max(...mine.map((p) => p[1]))); b += 1)
        for (
          let a = within(Math.min(...mine.map((p) => p[0])));
          a <= within(Math.max(...mine.map((p) => p[0])));
          a += 1
        )
          for (const up of [0, 1]) {
            const n = (b * CELLS + a) * 2 + up,
              x = a * STEP,
              y = b * STEP,
              rest = gone.has(n)
                ? null
                : around(
                    up
                      ? [
                          [x + STEP, y],
                          [x + STEP, y + STEP],
                          [x, y + STEP],
                        ]
                      : [
                          [x, y],
                          [x + STEP, y],
                          [x, y + STEP],
                        ],
                    mine,
                  );
            if (rest) {
              gone.add(n);
              left.push(...rest.flatMap(fan).flat(2));
            }
          }
      if (gone.size) out[`${i},${j}`] = { gone: [...gone], left };
    }
  return out;
};
