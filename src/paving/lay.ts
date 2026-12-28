import { within } from "../stone/zones.ts";
import type { Pattern, Plan, Surface } from "../contracts/paving.ts";

export type Ground = (x: number, y: number) => [road: number, walk: number, hard: number];
type Corner = [x: number, y: number, road: number, walk: number, hard: number];
export const GUTTER = 0.45,
  ROUNDED = 0.8;
export const rounded = (far: (x: number, y: number) => number, x: number, y: number): number =>
  (far(x - ROUNDED, y - ROUNDED) +
    far(x + ROUNDED, y - ROUNDED) +
    far(x - ROUNDED, y + ROUNDED) +
    far(x + ROUNDED, y + ROUNDED)) /
  4;
const CELL = 2;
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
export const laid = (
  { districts, rows, edge }: Plan,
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
  const put = (pattern: Pattern, poly: Corner[]): void => {
    if (poly.length < 3) return;
    const list = out.get(pattern) ?? [];
    out.set(pattern, list);
    for (let k = 1; k < poly.length - 1; k += 1)
      list.push(poly[0][0], poly[0][1], poly[k][0], poly[k][1], poly[k + 1][0], poly[k + 1][1]);
  };
  const share = (poly: Corner[], [row, ...others]: Plan["rows"], mx: number, my: number, size: number): void => {
    if (!row || poly.length < 3) return;
    const depth = (c: readonly number[]) => within(districts[row.district], c[0], c[1]),
      middle = depth([mx, my]),
      near = size * Math.SQRT2;
    if (middle < -near) {
      share(poly, others, mx, my, size);
      return;
    }
    const wide = edge?.wide ?? 0,
      meets =
        edge !== undefined &&
        middle < near + wide &&
        others.some((r) => r.pattern !== row.pattern && within(districts[r.district], mx, my) > -near);
    if (middle > near + wide) {
      put(row.pattern, poly);
      return;
    }
    const mine = keep(poly, depth);
    if (edge && meets) {
      put(
        row.pattern,
        keep(mine, (c) => depth(c) - wide),
      );
      put(
        edge.pattern,
        keep(mine, (c) => wide - depth(c)),
      );
    } else put(row.pattern, mine);
    share(
      keep(poly, (c) => -depth(c)),
      others,
      mx,
      my,
      size,
    );
  };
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
        const cuts =
          surface === "road" && !(gutters && rowAt("gutter", mx, my)) ? [(q: Corner) => q[2]] : CUTS[surface];
        share(
          cuts.reduce(keep, tri),
          rows.filter((r) => r.surface === surface),
          mx,
          my,
          size,
        );
      }
    }
  };
  for (let y = 0; y < wide; y += CELL) for (let x = 0; x < wide; x += CELL) cell(x0 + x, y0 + y, CELL);
  return out;
};
