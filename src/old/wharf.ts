import type { Raised } from "../bridge/raised.ts";
import { BOARD, OAK } from "../water/kinds.ts";
import { beam, type Edge, type Heap, type Node, sweep, BOTH } from "../water/sweep.ts";
import table from "./basin.json" with { type: "json" };
import { LEVEL, QUAY, ring, sides, toRing, wharfAt, yardAt, holds } from "./dock.ts";

/** A stretch of the edge of the basin: `wide` metres of planks on piles, or 0 for a wall of squared logs with the earth right behind it. */
export interface Run {
  wide: number;
  nodes: Node[];
}
const {
    bed,
    pace,
    piers,
    ladders,
    ground: { path },
  } = table,
  DEEP = LEVEL - bed + 0.4,
  OUT = 1.2,
  OVER = 0.5,
  AT = 1.2,
  EARTH = 0.06;
const PILE = 0.15,
  STUB = 0.55,
  RAIL = 0.17,
  EVERY = 4,
  BENT = 3,
  MARGIN = 6;
type Wet = (x: number, y: number) => boolean;
/** The edge as runs of places with the way to the land. Where the canal goes through it there is none. */
export const edges = (wet: Wet): Run[] => {
  const n = ring.length,
    runs: Run[] = [],
    corner = (k: number): readonly [number, number] => ring[(k + n) % n],
    out = (k: number): [number, number] => {
      const [ax, ay] = corner(k),
        [bx, by] = corner(k + 1),
        l = Math.hypot(bx - ax, by - ay) || 1;
      return [(by - ay) / l, -(bx - ax) / l];
    };
  let run: Run | null = null,
    s = 0;
  for (let k = 0; k <= n; k += 1) {
    const [ax, ay] = corner(k),
      [bx, by] = corner(k + 1),
      l = Math.hypot(bx - ax, by - ay),
      parts = Math.max(1, Math.round(l / pace)),
      own = out(k),
      last = out(k - 1),
      one = 1 + own[0] * last[0] + own[1] * last[1];
    for (let q = 0; q < (k === n ? 1 : parts); q += 1) {
      const x = ax + ((bx - ax) * q) / parts,
        y = ay + ((by - ay) * q) / parts,
        [ox, oy] = q ? own : [(own[0] + last[0]) / one, (own[1] + last[1]) / one],
        on = wharfAt(x, y),
        wide = on && Math.abs(on.out) < AT ? on.wharf.wide : 0,
        node: Node = { x, y, ox, oy, top: QUAY, level: LEVEL, s };
      s += l / parts;
      if (wet(x, y) || wet(x + own[0] * OUT, y + own[1] * OUT)) {
        run = null;
        continue;
      }
      if (run && run.wide !== wide) {
        run.nodes.push(node);
        run = null;
      }
      if (run) run.nodes.push(node);
      else runs.push((run = { wide, nodes: [node] }));
    }
  }
  return runs.filter(({ nodes }) => nodes.length > 1);
};
/** Planks across the way he walks, held by a beam that hangs over the water; under it, in the shade, the wall that holds the earth. */
const planked = (wide: number): Edge[] => [
  { a: [0.4, "level", -DEEP], b: [0.4, "top", -0.36], kind: OAK },
  { a: [0.4, "top", -0.36], b: [-OVER, "top", -0.36], kind: OAK },
  { a: [-OVER, "top", -0.36], b: [-OVER, "top", 0], kind: OAK },
  { a: [-OVER, "top", 0], b: [wide, "top", 0], kind: BOARD },
  { a: [wide, "top", 0], b: [wide, "top", -0.5], kind: BOARD },
];
const LOGS: Edge[] = [
  { a: [0, "level", -DEEP], b: [0, "top", -0.2], kind: OAK },
  { a: [0, "top", -0.2], b: [-0.05, "top", -0.2], kind: OAK },
  { a: [-0.05, "top", -0.2], b: [-0.05, "top", 0.06], kind: OAK },
  { a: [-0.05, "top", 0.06], b: [0.32, "top", 0.06], kind: OAK },
  { a: [0.32, "top", 0.06], b: [0.32, "top", -0.4], kind: OAK },
];
/** An upright timber: `ux`, `uy` lead along the edge. */
const upright = (h: Heap, x: number, y: number, ux: number, uy: number, r: number, from: number, to: number): void =>
  beam(h, [x - ux * r, y - uy * r, from], [x + ux * r, y + uy * r, from], r * 2, to - from, OAK, LEVEL);
const ladder = (h: Heap, x: number, y: number, ux: number, uy: number): void => {
  for (const d of [-0.24, 0.24]) upright(h, x + ux * d, y + uy * d, ux, uy, 0.04, LEVEL - 1.2, QUAY + 0.5);
  for (let z = LEVEL - 0.9; z < QUAY + 0.1; z += 0.3)
    beam(h, [x - ux * 0.24, y - uy * 0.24, z], [x + ux * 0.24, y + uy * 0.24, z], 0.05, 0.05, OAK, LEVEL);
};
const wharf = (h: Heap, { wide, nodes }: Run): void => {
  sweep(h, nodes, planked(wide), BOTH, 3);
  let climb = ladders / 2;
  nodes.forEach(({ x, y, ox, oy, s }, k) => {
    const ux = -oy,
      uy = ox,
      at = (off: number): [number, number] => [x + ox * off, y + oy * off],
      next = nodes[k + 1];
    upright(h, ...at(-0.24), ux, uy, PILE, bed - 1, QUAY - 0.3);
    if (k % 2 === 1) upright(h, ...at(-OVER - 0.13), ux, uy, 0.12, bed - 1, QUAY + 0.24 + 0.1 * Math.sin(x * 3 + y));
    if (k % EVERY === 2) upright(h, ...at(0.42), ux, uy, RAIL, QUAY - 0.1, QUAY + STUB);
    else if (next && k % EVERY !== 1)
      beam(
        h,
        [...at(-0.3), QUAY + 0.08],
        [next.x - next.ox * 0.3, next.y - next.oy * 0.3, QUAY + 0.08],
        0.2,
        0.18,
        OAK,
        LEVEL,
      );
    if (s - nodes[0].s > climb) {
      climb += ladders;
      ladder(h, ...at(-OVER - 0.1), ux, uy);
    }
  });
};
type Pier = (typeof piers)[number];
const pier = (h: Heap, { side, at: mid, long, wide }: Pier): void => {
  const {
      at,
      way: [ux, uy],
    } = sides[side],
    spot = (s: number, left: number, z: number): [number, number, number] => [...at(mid + s, left), z],
    half = wide / 2,
    bents = Math.max(2, Math.round(long / BENT));
  beam(h, spot(0, -0.3, QUAY - 0.12), spot(0, long, QUAY - 0.12), wide, 0.13, BOARD, LEVEL);
  for (const e of [-1, 1]) {
    beam(
      h,
      spot(e * (half - 0.2), 0, QUAY - 0.46),
      spot(e * (half - 0.2), long - 0.05, QUAY - 0.46),
      0.26,
      0.34,
      OAK,
      LEVEL,
    );
    beam(
      h,
      spot(e * (half - 0.14), 1.4, QUAY + 0.06),
      spot(e * (half - 0.14), long - 1.2, QUAY + 0.06),
      0.16,
      0.15,
      OAK,
      LEVEL,
    );
  }
  for (let k = 1; k <= bents; k += 1) {
    const left = (long - 0.35) * (k / bents);
    beam(h, spot(-half - 0.1, left, QUAY - 0.74), spot(half + 0.1, left, QUAY - 0.74), 0.28, 0.28, OAK, LEVEL);
    for (const e of [-1, 1])
      upright(
        h,
        ...at(mid + e * (half + 0.02), left),
        ux,
        uy,
        PILE,
        bed - 1,
        k === bents || k % 2 ? QUAY + 0.5 : QUAY - 0.2,
      );
  }
  ladder(h, ...at(mid + half + 0.12, long * 0.55), -uy, ux);
};
/** All timber of the edge and its piers. */
export const timber = (h: Heap, runs: readonly Run[]): void => {
  for (const run of runs)
    if (run.wide) wharf(h, run);
    else sweep(h, run.nodes, LOGS, BOTH, 3);
  for (const p of piers) pier(h, p);
};
const flat = (outline: readonly (readonly [number, number])[], z: number): Raised => ({
  rings: [[...outline, outline[0]].map(([x, y]) => [x, y, z, z])],
  grid: { x: 0, y: 0, n: 2, z: [z, z, z, z] },
});
/** What he walks on: the planks, the piers, and the path behind the logs, where the ground itself falls away. */
export const floors = (runs: readonly Run[]): Raised[] => [
  ...runs.map(({ wide, nodes }) =>
    flat(
      [
        ...nodes.map(({ x, y, ox, oy }) => [x - ox * (wide ? OVER : 0), y - oy * (wide ? OVER : 0)] as const),
        ...nodes.toReversed().map(({ x, y, ox, oy }) => [x + ox * (wide || path), y + oy * (wide || path)] as const),
      ],
      wide ? QUAY : QUAY - EARTH,
    ),
  ),
  ...piers.map(({ side, at: mid, long, wide }) => {
    const { at } = sides[side],
      half = wide / 2;
    return flat([at(mid - half, -0.3), at(mid + half, -0.3), at(mid + half, long), at(mid - half, long)], QUAY);
  }),
];
/** The trodden ground behind the edge as a sheet of squares of `step` metres. Each corner says how far inside its outer edge it lies, how far from the water or from the planks, and how black with coal and how yellow with sawdust it is. */
export const yard = (wet: Wet, step = 2): { at: number[]; how: number[]; index: number[] } => {
  const xs = ring.map(([x]) => x),
    ys = ring.map(([, y]) => y),
    room = 26,
    x0 = Math.floor((Math.min(...xs) - room) / step),
    y0 = Math.floor((Math.min(...ys) - room) / step),
    nx = Math.ceil((Math.max(...xs) + room) / step) - x0 + 1,
    ny = Math.ceil((Math.max(...ys) + room) / step) - y0 + 1,
    at: number[] = [],
    how: number[] = [],
    index: number[] = [],
    own = new Int32Array(nx * ny).fill(-1);
  const seen = Array.from({ length: nx * ny }, (_, k): [number, number, number, number] => {
    const x = (x0 + (k % nx)) * step,
      y = (y0 + Math.floor(k / nx)) * step,
      off = holds(x, y) ? -toRing(x, y) : toRing(x, y);
    if (off > room || off < -MARGIN) return [-9, off, 0, 0];
    if (off > 0 && wet(x, y)) return [-9, -step, 0, 0];
    const on = wharfAt(x, y, MARGIN),
      of = on?.wharf.of,
      bare = on && on.s > on.wharf.from + 1 && on.s < on.wharf.to - 1 ? on.out - on.wharf.wide + 0.3 : off;
    return [yardAt(x, y), Math.min(off, bare), Number(of === "coal"), Number(of === "sawdust")];
  });
  const put = (k: number): number => {
    if (own[k] < 0) {
      own[k] = at.length / 3;
      at.push((x0 + (k % nx)) * step, QUAY - EARTH, -(y0 + Math.floor(k / nx)) * step);
      how.push(...seen[k]);
    }
    return own[k];
  };
  for (let v = 0; v < ny - 1; v += 1)
    for (let u = 0; u < nx - 1; u += 1) {
      const cell = [v * nx + u, v * nx + u + 1, (v + 1) * nx + u + 1, (v + 1) * nx + u];
      if (
        cell.every((k) => seen[k][0] < -2) ||
        cell.every((k) => seen[k][1] < 0) ||
        cell.some((k) => seen[k][0] === -9 && seen[k][1] === -step)
      )
        continue;
      const [a, b, c, d] = cell.map(put);
      index.push(a, b, c, a, c, d);
    }
  return { at, how, index };
};
