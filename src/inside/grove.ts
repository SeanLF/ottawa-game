import { atOnce } from "./bites.ts";
import { away } from "./court.ts";
import { on, type Plan, type Plate, type Point, type Segment, type Story } from "./plan.ts";

export interface Tree {
  x: number;
  y: number;
  z: number;
  size: number;
  r: number;
}
export interface Reach {
  line: Point[];
  ends: [Point, Point];
}
export interface Box {
  mid: Point;
  along: Point;
  long: number;
  span: number;
}
const TALL = 9.6,
  RING = 1.95,
  PASS = 1.5,
  APART = 6.5,
  EACH = 3,
  INSIDE = 1.1,
  STEP = 0.5,
  LONGEST = 8,
  BRIDGE = 2.6,
  LEAST = 4,
  ENTRY = 14;
export const WATER = 0.68,
  KERB = 0.28;
const near = ([ax, ay, bx, by]: Segment, x: number, y: number) => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};
const ring = (r: readonly Point[]): Segment[] => r.map((p, k) => [...p, ...r[(k + 1) % r.length]]);
const hard = (s: Story): Segment[] => [...s.walls, ...s.rails, ...s.rooms.flatMap((r) => r.front)];
const stairs = (plan: Plan, s: Story, x: number, y: number) =>
  Math.min(
    99,
    ...plan.ramps.filter((r) => r.levels.includes(s.level)).map((r) => near([...r.low, ...r.high], x, y) - plan.half),
  );
/** The smallest box around an opening, along its longer side. */
export const boxOf = (outer: readonly Point[]): Box => {
  let best: Box | null = null;
  for (const [ax, ay, bx, by] of ring(outer)) {
    const l = Math.hypot(bx - ax, by - ay);
    if (l < 0.5) continue;
    const u: Point = [(bx - ax) / l, (by - ay) / l],
      a = outer.map(([x, y]) => x * u[0] + y * u[1]),
      b = outer.map(([x, y]) => y * u[0] - x * u[1]),
      lo = [Math.min(...a), Math.min(...b)],
      hi = [Math.max(...a), Math.max(...b)],
      w = hi[0] - lo[0],
      d = hi[1] - lo[1],
      ma = (lo[0] + hi[0]) / 2,
      mb = (lo[1] + hi[1]) / 2;
    if (best && w * d >= best.long * best.span) continue;
    best = {
      mid: [ma * u[0] - mb * u[1], ma * u[1] + mb * u[0]],
      along: w > d ? u : [-u[1], u[0]],
      long: Math.max(w, d),
      span: Math.min(w, d),
    };
  }
  return best ?? { mid: outer[0] as Point, along: [1, 0], long: 0, span: 0 };
};
/** Beams across a room, cut to its walls. */
export const beams = (p: Plate, every: number): Segment[] => {
  const {
      mid,
      along: [ux, uy],
      long,
      span,
    } = boxOf(p.outer),
    out: Segment[] = [],
    fine = 0.4;
  for (let a = -long / 2 + every / 2; a < long / 2; a += every) {
    const at = (c: number): Point => [mid[0] + ux * a - uy * c, mid[1] + uy * a + ux * c];
    let from: number | null = null;
    for (let c = -span / 2; c <= span / 2 + fine; c += fine) {
      const here = on([p], ...at(c));
      if (here && from === null) from = c;
      if (!here && from !== null) {
        if (c - from > 1) out.push([...at(from), ...at(c - fine)]);
        from = null;
      }
    }
  }
  return out;
};
/** Where large trees stand: on a floor that is open above, with room to walk around them. Pauses after every column of the search. */
export const groveOf = function* (plan: Plan): Generator<"more", Tree[]> {
  const out: Tree[] = [];
  for (const s of plan.stories) {
    const up = plan.stories.find((o) => o.level === s.level + 1),
      over = plan.stories.find((o) => o.level === s.level + 2),
      edges = hard(s);
    for (const h of up?.holes ?? []) {
      const xs = h.outer.map((p) => p[0]),
        ys = h.outer.map((p) => p[1]),
        rim = [h.outer, ...h.holes].flatMap(ring),
        spots: Tree[] = [];
      for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.7) {
        yield "more";
        for (let y = Math.min(...ys); y < Math.max(...ys); y += 0.7) {
          if (!on([h], x, y) || !on(s.plates, x, y) || Math.min(...rim.map((e) => near(e, x, y))) < INSIDE) continue;
          const high = (up as Story).ceiling + (over ? (on(over.holes, x, y) ? 6 : 0) : 2) - s.floor,
            size = Math.min(1.15, (high - 0.5) / TALL),
            room = Math.min(...edges.map((e) => near(e, x, y)), stairs(plan, s, x, y));
          if (size > 0.6 && room > RING * size + PASS) spots.push({ x, y, z: s.floor, size, r: room });
        }
      }
      let many = 0;
      for (const t of spots.sort((a, b) => b.r - a.r))
        if (many < EACH && out.every((o) => o.z !== t.z || Math.hypot(o.x - t.x, o.y - t.y) > APART)) {
          out.push({ ...t, r: RING * t.size });
          many += 1;
        }
    }
  }
  return out;
};
export const grove = (plan: Plan): Tree[] => atOnce(groveOf(plan));
/** The stream in the middle of the halls, cut into stretches with a crossing between them. Pauses often. */
export const brookOf = function* (s: Story, plan: Plan, trees: readonly Tree[]): Generator<"more", Reach[]> {
  const out: Reach[] = [],
    edges = hard(s),
    half = WATER + KERB,
    gates = plan.doors.filter((d) => d.level === s.level);
  const clear = (x: number, y: number) =>
    on(s.plates, x, y) &&
    away(s, x, y) > half + 0.9 &&
    edges.every((e) => near(e, x, y) > half + 1.9) &&
    stairs(plan, s, x, y) > half + 1.8 &&
    trees.every((t) => t.z !== s.floor || Math.hypot(t.x - x, t.y - y) > t.r + half + 1.4) &&
    gates.every((g) => Math.hypot(g.at[0] - x, g.at[1] - y) > 6) &&
    out.every((r) => r.line.every((p) => Math.hypot(p[0] - x, p[1] - y) > BRIDGE));
  const length = (w: number[]) =>
      w.reduce((a, _, k) => (k < 6 || k % 2 ? a : a + Math.hypot(w[k] - w[k - 2], w[k + 1] - w[k - 1])), 0),
    main = s.ways.filter((w) => w[0] === 1).sort((a, b) => length(b) - length(a));
  for (const [, , , , ...way] of main.filter(
    (w, k) =>
      s.level === 0 ||
      (s.level === 1 && k === 0) ||
      gates.some((g) =>
        w.some((_, q) => q > 3 && q % 2 === 0 && Math.hypot(w[q] - g.at[0], w[q + 1] - g.at[1]) < ENTRY),
      ),
  )) {
    const path: Point[] = [];
    for (let k = 2; k < way.length; k += 2) {
      const ax = way[k - 2],
        ay = way[k - 1],
        l = Math.hypot(way[k] - ax, way[k + 1] - ay);
      for (let d = 0; d < l; d += STEP) path.push([ax + ((way[k] - ax) * d) / l, ay + ((way[k + 1] - ay) * d) / l]);
    }
    const bent = path.map(([x, y], k): Point => {
        const [a, b] = [path[Math.max(0, k - 2)], path[Math.min(path.length - 1, k + 2)]],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          w = Math.sin(k * 0.27) * 0.32;
        return [x - ((b[1] - a[1]) / l) * w, y + ((b[0] - a[0]) / l) * w];
      }),
      made: Reach[] = [];
    let line: Point[] = [],
      gap = 0;
    const close = () => {
      if ((line.length - 1) * STEP >= LEAST) {
        made.push({ line, ends: [line[0], line[line.length - 1]] });
        gap = Math.ceil(BRIDGE / STEP);
      }
      line = [];
    };
    for (const [k, p] of bent.entries()) {
      if (k % 6 === 5) yield "more";
      if (gap > 0) {
        gap -= 1;
        continue;
      }
      if (clear(...p)) line.push(p);
      else close();
      if (line.length * STEP > LONGEST) close();
    }
    close();
    out.push(...made);
  }
  return out;
};
export const brook = (...of: Parameters<typeof brookOf>): Reach[] => atOnce(brookOf(...of));
