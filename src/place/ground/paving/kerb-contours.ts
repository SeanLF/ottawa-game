import type { Pattern, Plan, Surface } from "../../../base/contracts/paving.ts";
import { within } from "../stone-paving/paving-patterns.ts";

export type Ground = (x: number, y: number) => [road: number, walk: number, hard: number];
export const GUTTER = 0.45,
  ROUNDED = 0.8;
export const rounded = (far: (x: number, y: number) => number, x: number, y: number): number =>
  (far(x - ROUNDED, y - ROUNDED) +
    far(x + ROUNDED, y - ROUNDED) +
    far(x - ROUNDED, y + ROUNDED) +
    far(x + ROUNDED, y + ROUNDED)) /
  4;
const CELL = 2,
  STRIDE = 5;
type Cut = (points: number[], i: number) => number;
const road: Cut = (p, i) => p[i + 2],
  walk: Cut = (p, i) => p[i + 3],
  hard: Cut = (p, i) => p[i + 4],
  gutter: Cut = (p, i) => road(p, i) - GUTTER,
  borders = [road, gutter, walk, hard],
  plain = [road];
const CUTS: Record<Surface, Cut[]> = {
  road: [gutter],
  gutter: [road, (p, i) => -gutter(p, i)],
  walk: [(p, i) => -road(p, i), walk],
  square: [(p, i) => -road(p, i), (p, i) => -walk(p, i), hard],
  verge: [(p, i) => -road(p, i), (p, i) => -walk(p, i), (p, i) => -hard(p, i)],
};
export const laid = (
  { districts, rows, edge }: Plan,
  x0: number,
  y0: number,
  wide: number,
  ground: Ground,
): Map<Pattern, number[]> => {
  const out = new Map<Pattern, number[]>(),
    surfaces = (Object.keys(CUTS) as Surface[])
      .map((surface) => ({ surface, matching: rows.filter((r) => r.surface === surface) }))
      .filter(({ matching }) => matching.length),
    points: number[] = [],
    tri: number[] = [],
    left: number[] = [],
    right: number[] = [];
  const keep = (poly: number[], far: Cut, result: number[] = []): number[] => {
    result.length = 0;
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k],
        b = poly[(k + 1) % poly.length],
        from = far(points, a),
        to = far(points, b);
      if (from >= 0) result.push(a);
      if (from >= 0 !== to >= 0) {
        const t = from / (from - to);
        result.push(points.length);
        for (let i = 0; i < STRIDE; i++) points.push(points[a + i] + (points[b + i] - points[a + i]) * t);
      }
    }
    return result;
  };
  const rowAt = (surface: Surface, x: number, y: number) =>
    rows.find((r) => r.surface === surface && within(districts[r.district], x, y) >= 0);
  const put = (pattern: Pattern, poly: number[]): void => {
    if (poly.length < 3) return;
    const list = out.get(pattern) ?? [];
    out.set(pattern, list);
    for (let k = 1; k < poly.length - 1; k += 1)
      list.push(
        points[poly[0]],
        points[poly[0] + 1],
        points[poly[k]],
        points[poly[k] + 1],
        points[poly[k + 1]],
        points[poly[k + 1] + 1],
      );
  };
  const share = (poly: number[], matching: Plan["rows"], mx: number, my: number, size: number): void => {
    const row = matching[0];
    if (!row || poly.length < 3) return;
    const middle = within(districts[row.district], mx, my),
      near = size * Math.SQRT2;
    if (middle < -near) {
      share(poly, matching.slice(1), mx, my, size);
      return;
    }
    if (middle > near + (edge?.wide ?? 0)) {
      put(row.pattern, poly);
      return;
    }
    const others = matching.slice(1),
      depth: Cut = (p, i) => within(districts[row.district], p[i], p[i + 1]),
      wide = edge?.wide ?? 0,
      meets =
        edge !== undefined &&
        middle < near + wide &&
        others.some((r) => r.pattern !== row.pattern && within(districts[r.district], mx, my) > -near);
    const mine = keep(poly, depth);
    if (edge && meets) {
      put(
        row.pattern,
        keep(mine, (p, i) => depth(p, i) - wide),
      );
      put(
        edge.pattern,
        keep(mine, (p, i) => wide - depth(p, i)),
      );
    } else put(row.pattern, mine);
    share(
      keep(poly, (p, i) => -depth(p, i)),
      others,
      mx,
      my,
      size,
    );
  };
  const triangle = (a: number, b: number, c: number, size: number) => {
    tri.length = 0;
    tri.push(a * STRIDE, b * STRIDE, c * STRIDE);
    const mx = (points[tri[0]] + points[tri[1]] + points[tri[2]]) / 3,
      my = (points[tri[0] + 1] + points[tri[1] + 1] + points[tri[2] + 1]) / 3;
    for (const { surface, matching } of surfaces) {
      const cuts = surface === "road" && !rowAt("gutter", mx, my) ? plain : CUTS[surface];
      let poly = tri;
      for (const cut of cuts) poly = keep(poly, cut, poly === left ? right : left);
      share(poly, matching, mx, my, size);
    }
  };
  const cell = (a: number, size: number) => {
    const b = a + size,
      c = a + 3 * size,
      d = c + size;
    triangle(a, b, c, size);
    triangle(b, d, c, size);
  };
  const mixed = () => {
    for (const far of borders) {
      const side = far(points, 0) >= 0;
      for (let i = STRIDE; i < points.length; i += STRIDE) if (far(points, i) >= 0 !== side) return true;
    }
    return false;
  };
  for (let y = 0; y < wide; y += CELL)
    for (let x = 0; x < wide; x += CELL) {
      points.length = 0;
      for (let j = 0; j <= CELL; j++)
        for (let i = 0; i <= CELL; i++) {
          const px = x0 + x + i,
            py = y0 + y + j,
            values = ground(px, py);
          points.push(px, py, values[0], values[1], values[2]);
        }
      if (mixed()) {
        cell(0, 1);
        cell(1, 1);
        cell(3, 1);
        cell(4, 1);
      } else cell(0, CELL);
    }
  return out;
};
