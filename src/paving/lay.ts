import { within } from "../stone/zones.ts";
import type { Pattern, Plan, Surface } from "./plan.ts";

/** Metres from a place to the edge of the road and of the sidewalk, positive on them, and whether the ground there is hard. */
export type Ground = (x: number, y: number) => [road: number, walk: number, hard: number];
type Corner = [x: number, y: number, road: number, walk: number, hard: number];
export const GUTTER = 0.45,
  CELL = 2;
const keep = (poly: Corner[], far: (c: Corner) => number): Corner[] =>
  poly.flatMap((a, k) => {
    const b = poly[(k + 1) % poly.length],
      from = far(a),
      to = far(b),
      out: Corner[] = from >= 0 ? [a] : [];
    if (from >= 0 !== to >= 0) {
      const t = from / (from - to);
      out.push(a.map((v, i) => v + (b[i] - v) * t) as Corner);
    }
    return out;
  });
const CUTS: Record<Surface, ((c: Corner) => number)[]> = {
  road: [(c) => c[2] - GUTTER],
  gutter: [(c) => c[2], (c) => GUTTER - c[2]],
  walk: [(c) => -c[2], (c) => c[3]],
  square: [(c) => -c[2], (c) => -c[3], (c) => c[4]],
  verge: [(c) => -c[2], (c) => -c[3], (c) => -c[4]],
};
/** The triangles of each pattern in a square of ground, as x and y in turn, turning left. */
export const laid = (
  { districts, rows }: Plan,
  x0: number,
  y0: number,
  wide: number,
  ground: Ground,
): Map<Pattern, number[]> => {
  const out = new Map<Pattern, number[]>(),
    gutters = rows.some((r) => r.surface === "gutter"),
    corner = (x: number, y: number): Corner => [x, y, ...ground(x, y)];
  const rowAt = (surface: Surface, x: number, y: number) =>
    rows.find((r) => r.surface === surface && within(districts[r.district], x, y) >= 0);
  const cell = (x: number, y: number, size: number): void => {
    const [a, b, c, d] = [corner(x, y), corner(x + size, y), corner(x, y + size), corner(x + size, y + size)];
    if (size === CELL) {
      const all = [
        a,
        b,
        c,
        d,
        corner(x + 1, y),
        corner(x, y + 1),
        corner(x + 1, y + 1),
        corner(x + 2, y + 1),
        corner(x + 1, y + 2),
      ];
      const mixed = [(q: Corner) => q[2], (q: Corner) => q[2] - GUTTER, (q: Corner) => q[3], (q: Corner) => q[4]].some(
        (far) => all.some((q) => far(q) >= 0 !== far(all[0]) >= 0),
      );
      if (mixed) {
        for (const [p, q] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ])
          cell(x + p, y + q, 1);
        return;
      }
    }
    for (const tri of [
      [a, b, c],
      [b, d, c],
    ]) {
      const mx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3,
        my = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
      for (const surface of Object.keys(CUTS) as Surface[]) {
        const row = rowAt(surface, mx, my);
        if (!row) continue;
        const cuts =
            surface === "road" && !(gutters && rowAt("gutter", mx, my)) ? [(q: Corner) => q[2]] : CUTS[surface],
          poly = cuts.reduce(keep, tri);
        if (poly.length < 3) continue;
        const list = out.get(row.pattern) ?? [];
        out.set(row.pattern, list);
        for (let k = 1; k < poly.length - 1; k += 1)
          list.push(poly[0][0], poly[0][1], poly[k][0], poly[k][1], poly[k + 1][0], poly[k + 1][1]);
      }
    }
  };
  for (let y = 0; y < wide; y += CELL) for (let x = 0; x < wide; x += CELL) cell(x0 + x, y0 + y, CELL);
  return out;
};
