import { MathUtils } from "three";
import { BOTH, beam, DREAM, type Edge, type Heap, type Node, type Point, sweep } from "./extruded-banks.ts";
import rules from "./shore-edges.json" with { type: "json" };
import { ASHLAR, BOARD, MOSSY, SLAB, SOIL } from "./surface-codes.ts";

export interface Run {
  kind: (typeof KINDS)[number];
  sort: number;
  ends: number;
  nodes: Node[];
}
const KINDS = ["wall", "steps", "reeds", "deck", "lilies"] as const;
export const parse = (rows: Float32Array): Run[] => {
  const out: Run[] = [];
  let last = -1;
  for (let k = 0; k < rows.length; k += rules.stride) {
    const [x, y, ox, oy, top, level, s, kind, sort, ends, run] = rows.subarray(k, k + rules.stride);
    if (run !== last) {
      out.push({ kind: KINDS[kind], sort, ends, nodes: [] });
      last = run;
    }
    out[out.length - 1].nodes.push({ x, y, ox, oy, top, level, s });
  }
  return out;
};
const chain = (points: Point[], kinds: number[]): Edge[] =>
  kinds.map((kind, k) => ({ a: points[k], b: points[k + 1], kind }));
export const wallOf = (sort: number): Edge[] => {
  const { deep, lip, slab, back, wide } = rules.wall;
  return chain(
    [
      [0, "level", -deep],
      [0, "top", -slab],
      [-lip, "top", -slab],
      [-lip, "top", 0],
      [wide[sort], "top", 0],
      [wide[sort], "top", -back],
    ],
    [ASHLAR, SLAB, SLAB, SLAB, ASHLAR],
  );
};
export const treads = (drop: number): number[] => {
  const { rise, low } = rules.steps,
    n = Math.max(1, Math.ceil((drop - low) / rise - 0.05));
  return Array.from({ length: n }, (_, k) => (-(drop - low) * (k + 1)) / n);
};
const stepsOf = (drop: number): Edge[] => {
  const { tread, deep, step } = rules.steps,
    points: Point[] = [[-rules.wall.lip - step, "top", 0.004]],
    kinds: number[] = [];
  treads(drop).forEach((z, k) => {
    const off = -rules.wall.lip - step - k * tread;
    points.push([off, "top", z], [off - tread, "top", z]);
    kinds.push(MOSSY, MOSSY);
  });
  points.push([points[points.length - 1][0], "level", -deep]);
  return chain(points, [...kinds, MOSSY])
    .reverse()
    .map(({ a, b, kind }) => ({ a: b, b: a, kind }));
};
export const bankOf = (): Edge[] =>
  chain(
    [
      [-5.0, "level", -0.8],
      [-4.0, "level", -0.16],
      [-2.7, "level", 0.1],
      [-1.5, "level", 0.34],
      [-0.4, "top", -0.04],
      [0.55, "top", 0.05],
      [1.0, "top", -0.12],
    ],
    [SOIL, SOIL, SOIL, SOIL, SOIL, SOIL],
  );
export const bankAt = (n: Node, off: number): number => {
  const edges = bankOf(),
    z = ([, from, more]: Point) => n[from] + more,
    on = edges.find((e) => off >= e.a[0] && off <= e.b[0]);
  if (!on) return off < edges[0].a[0] ? z(edges[0].a) : z(edges[edges.length - 1].b);
  return z(on.a) + ((z(on.b) - z(on.a)) * (off - on.a[0])) / (on.b[0] - on.a[0]);
};
const taper = (nodes: Node[], far: number) => {
  const a = nodes[0].s,
    b = nodes[nodes.length - 1].s;
  return (s: number) => {
    const t = Math.min(1, Math.min(s - a, b - s) / far);
    return 0.12 + 0.88 * Math.sqrt(Math.max(0, t)) * (0.86 + 0.14 * Math.sin(s * 0.55) + 0.1 * Math.sin(s * 0.21 + 2));
  };
};
const along = (nodes: Node[], s: number): Node => {
  const k = Math.max(
      1,
      nodes.findIndex((n) => n.s >= s),
    ),
    a = nodes[k - 1],
    b = nodes[k] ?? a,
    t = b.s > a.s ? Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s))) : 0;
  return {
    x: MathUtils.lerp(a.x, b.x, t),
    y: MathUtils.lerp(a.y, b.y, t),
    ox: MathUtils.lerp(a.ox, b.ox, t),
    oy: MathUtils.lerp(a.oy, b.oy, t),
    top: MathUtils.lerp(a.top, b.top, t),
    level: MathUtils.lerp(a.level, b.level, t),
    s,
  };
};
export const spotOn = (nodes: Node[], s: number, off: number): [x: number, y: number, node: Node] => {
  const n = along(nodes, s);
  return [n.x + n.ox * off, n.y + n.oy * off, n];
};
export const taperOf = (nodes: Node[]) => taper(nodes, rules.reeds.taper);
export interface Bench {
  off: number;
  z: number;
  foot: number;
  a: number;
  b: number;
}
export const benches = (nodes: Node[]): Bench[] => {
  const mid = nodes[nodes.length >> 1],
    down = treads(mid.top - mid.level),
    { tread, seat, seatLong, seatGap, step } = rules.steps,
    from = nodes[0].s,
    to = nodes[nodes.length - 1].s,
    out: Bench[] = [];
  down.forEach((foot, k) => {
    if (k % 2 === 0)
      for (let a = from + 0.9 + k * 1.4; a + seatLong < to - 0.6; a += seatLong + seatGap)
        out.push({
          off: -rules.wall.lip - step - k * tread + seat / 2 + 0.05,
          z: k ? down[k - 1] : 0,
          foot,
          a,
          b: a + seatLong,
        });
  });
  return out;
};
const steps = (h: Heap, { nodes }: Run) => {
  const mid = nodes[nodes.length >> 1],
    { sit, seat } = rules.steps;
  sweep(h, nodes, stepsOf(mid.top - mid.level), DREAM, 3);
  for (const { off, z, foot, a, b } of benches(nodes)) {
    const [ax, ay, p] = spotOn(nodes, a, off),
      [bx, by, q] = spotOn(nodes, b, off);
    beam(
      h,
      [ax, ay, p.top + z - 0.01],
      [bx, by, q.top + z - 0.01],
      seat,
      Math.max(0.1, sit - (z - foot)),
      BOARD,
      p.level - 9,
      DREAM,
    );
  }
};
const deck = (h: Heap, { nodes }: Run) => {
  const { wide, high, thick, leg, post } = rules.deck,
    edges = chain(
      [
        [0.2, "level", high - thick],
        [-wide, "level", high - thick],
        [-wide, "level", high],
        [0.2, "level", high],
      ],
      [BOARD, BOARD, BOARD],
    ),
    from = nodes[0].s,
    to = nodes[nodes.length - 1].s;
  sweep(h, nodes, edges, DREAM, 0);
  for (const s of [from, to]) {
    const [ax, ay, a] = spotOn(nodes, s, 0),
      [bx, by] = spotOn(nodes, s, -wide);
    beam(
      h,
      [ax, ay, a.level + high - thick],
      [bx, by, a.level + high - thick],
      0.12,
      thick + 0.02,
      BOARD,
      a.level,
      DREAM,
    );
  }
  for (let s = from + 0.3; s < to; s += (to - from - 0.6) / Math.max(1, Math.round((to - from) / 3.2))) {
    const [x, y, n] = spotOn(nodes, s, -wide + 0.15);
    beam(h, [x - 0.11, y, n.level - leg], [x + 0.11, y, n.level - leg], 0.22, leg + high + post, BOARD, n.level, DREAM);
  }
  const n = along(nodes, from + 1.4),
    drop = n.top - n.level - high,
    many = Math.max(1, Math.round(drop / 0.2));
  for (let k = 1; k < many; k += 1) {
    const off = -0.12 - k * 0.32,
      [ax, ay, a] = spotOn(nodes, from + 0.4, off),
      [bx, by] = spotOn(nodes, from + 2.6, off);
    beam(h, [ax, ay, a.level + high], [bx, by, a.level + high], 0.34, drop * (1 - k / many), BOARD, a.level, DREAM);
  }
};
export const raise = (h: Heap, run: Run) => {
  if (run.nodes.length < 2) return;
  if (run.kind === "wall") sweep(h, run.nodes, wallOf(run.sort), BOTH, run.ends);
  else if (run.kind === "steps") steps(h, run);
  else if (run.kind === "reeds") sweep(h, run.nodes, bankOf(), DREAM, 0, taperOf(run.nodes));
  else if (run.kind === "deck") deck(h, run);
};
