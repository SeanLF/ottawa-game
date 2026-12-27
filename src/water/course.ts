import { inside, type Point, toWater } from "../beach/shore.ts";
import { STEP, type Stop } from "./lane.ts";

export type Row = [x: number, y: number, left: number, right: number];
/** The Skateway: outlines of the ice the blocks do not hold, the banks round it, and a row for every five metres of each line. */
export interface Course {
  level: number;
  ice: Point[][];
  shore: Point[][];
  lines: { line: number; from: number; round: boolean; rows: Row[] }[];
}

export const stopsOf = ({ level, lines }: Course): Stop[] =>
  lines.flatMap(({ line, from, round, rows }) =>
    rows.map(([x, y, left, right], n): Stop => {
      const many = rows.length,
        at = (k: number): Row => (round ? rows[(k + many) % many] : rows[Math.max(0, Math.min(many - 1, k))]),
        [ax, ay] = at(n - 1),
        [bx, by] = at(n + 1),
        long = Math.hypot(bx - ax, by - ay) || 1;
      return {
        line,
        k: from + n,
        x,
        y,
        ux: (bx - ax) / long,
        uy: (by - ay) / long,
        left,
        right,
        level,
        ...(round ? { round: many } : {}),
      };
    }),
  );
export const iceIn = ({ ice }: Pick<Course, "ice">): ((x: number, y: number) => boolean) => {
  const all = ice.map((ring) => ({
    ring,
    x0: Math.min(...ring.map((p) => p[0])),
    y0: Math.min(...ring.map((p) => p[1])),
    x1: Math.max(...ring.map((p) => p[0])),
    y1: Math.max(...ring.map((p) => p[1])),
  }));
  return (x, y) => all.some((o) => x >= o.x0 && x <= o.x1 && y >= o.y0 && y <= o.y1 && inside(o.ring, x, y));
};
/** A round curve through the points, one point for every `step` metres. A closed one gets a number of points that `whole` divides. */
export const curve = (points: readonly Point[], step: number, round = false, whole = 1): Point[] => {
  const many = points.length,
    at = (k: number): Point => (round ? points[(k + many) % many] : points[Math.max(0, Math.min(many - 1, k))]),
    fine: Point[] = [];
  for (let k = 0; k < (round ? many : many - 1); k += 1) {
    const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)],
      n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1])));
    for (let q = 0; q < n; q += 1) {
      const t = q / n,
        mix = (i: 0 | 1): number =>
          0.5 *
          (2 * b[i] +
            (c[i] - a[i]) * t +
            (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t +
            (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t);
      fine.push([mix(0), mix(1)]);
    }
  }
  fine.push(round ? fine[0] : points[many - 1]);
  const far = [0];
  for (let k = 1; k < fine.length; k += 1)
    far.push(far[k - 1] + Math.hypot(fine[k][0] - fine[k - 1][0], fine[k][1] - fine[k - 1][1]));
  const long = far[far.length - 1],
    count = Math.max(1, Math.round(long / step / whole)) * whole,
    each = long / count,
    out: Point[] = [];
  for (let k = 0, q = 0; k < (round ? count : count + 1); k += 1) {
    while (q < far.length - 2 && far[q + 1] < k * each) q += 1;
    const t = (k * each - far[q]) / (far[q + 1] - far[q] || 1);
    out.push([fine[q][0] + (fine[q + 1][0] - fine[q][0]) * t, fine[q][1] + (fine[q + 1][1] - fine[q][1]) * t]);
  }
  return out;
};
/** How far the ice reaches from a point to one side, at most `most`. */
export const reach = (on: (x: number, y: number) => boolean, [x, y]: Point, [nx, ny]: Point, most: number): number => {
  let far = 0;
  while (far < most && on(x + nx * (far + 0.5), y + ny * (far + 0.5))) far += 0.5;
  return far;
};
/** How much swept ice lies on both sides of a point: metres to the edge of the lane on its left and right, below 0 beyond it. */
export const sweptBy = (stops: readonly Stop[]): ((x: number, y: number) => [left: number, right: number]) => {
  const WIDE = 32,
    cells = new Map<string, Stop[]>();
  for (const n of stops) {
    const key = `${Math.floor(n.x / WIDE)},${Math.floor(n.y / WIDE)}`,
      had = cells.get(key);
    if (had) had.push(n);
    else cells.set(key, [n]);
  }
  return (x, y) => {
    const i = Math.floor(x / WIDE),
      j = Math.floor(y / WIDE),
      best = new Map<number, { n: Stop; far: number }>();
    for (let a = i - 1; a <= i + 1; a += 1)
      for (let b = j - 1; b <= j + 1; b += 1)
        for (const n of cells.get(`${a},${b}`) ?? []) {
          const far = Math.hypot(n.x - x, n.y - y),
            had = best.get(n.line);
          if (!had || far < had.far) best.set(n.line, { n, far });
        }
    let out: [number, number] = [-WIDE, -WIDE];
    for (const { n } of best.values()) {
      const over = (y - n.y) * n.ux - (x - n.x) * n.uy,
        past = Math.max(0, Math.abs((x - n.x) * n.ux + (y - n.y) * n.uy) - STEP),
        now: [number, number] = [n.left - over - past, n.right + over - past];
      if (Math.min(...now) > Math.min(...out)) out = now;
    }
    return out;
  };
};
const BOX = 32;
/** Whether a spot lies less than so many metres from the edge of the water. It asks only the pieces of shore round the spot, for the whole shore is long and every fence asks. */
export const beside = (shore: readonly Point[][], reach: number): ((x: number, y: number) => boolean) => {
  const cells = new Map<string, Point[][]>(),
    cell = (v: number): number => Math.floor(v / BOX);
  for (const line of shore)
    for (let k = 1; k < line.length; k += 1) {
      const piece = [line[k - 1], line[k]],
        [[ax, ay], [bx, by]] = piece;
      for (let i = cell(Math.min(ax, bx) - reach); i <= cell(Math.max(ax, bx) + reach); i += 1)
        for (let j = cell(Math.min(ay, by) - reach); j <= cell(Math.max(ay, by) + reach); j += 1) {
          const key = `${i},${j}`,
            had = cells.get(key);
          if (had) had.push(piece);
          else cells.set(key, [piece]);
        }
    }
  return (x, y) => {
    const near = cells.get(`${cell(x)},${cell(y)}`);
    return near !== undefined && banks(near, x, y) < reach;
  };
};
export const banks = (shore: readonly Point[][], x: number, y: number): number => Math.abs(toWater(shore, x, y));
