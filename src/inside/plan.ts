import type { Court } from "./court.ts";
import type { Put } from "./furnish.ts";
import { falling } from "./fall.ts";
import { type Along, type RailKind, railingsOf, unrailed } from "./railings.ts";
import { along, riseOn, rowsOf, solidsOf } from "./solids.ts";
import type { Fitted } from "./washrooms.ts";

export type Point = [x: number, y: number];
export type Segment = [ax: number, ay: number, bx: number, by: number];
export interface Plate {
  outer: Point[];
  holes: Point[][];
}
export interface Room {
  name: string;
  kind: string;
  group: string;
  area: number;
  at: Point;
  floor: Plate[];
  solid: Segment[];
  glass: Segment[];
  front: Segment[];
  door: Segment | null;
  shut: boolean;
  goods?: string[];
  once?: string[];
  puts?: readonly Put[];
  line?: number;
  fitted?: Fitted;
  late?: boolean;
}
export interface Label {
  seg: Segment;
  out: Point;
  low: number;
  high: number;
  name: string;
  size: number;
}
export interface Story {
  court?: Court;
  level: number;
  floor: number;
  ceiling: number;
  plates: Plate[];
  over: Plate[];
  holes: Plate[];
  walls: Segment[];
  low?: ReadonlyMap<Segment, number>;
  rails: Segment[];
  railed?: RailKind[];
  rooms: Room[];
  ways: number[][];
  labels?: Label[];
}
export interface Ramp {
  levels: [number, number];
  low: Point;
  high: Point;
  half?: number;
  still?: boolean;
  free?: boolean;
  block?: boolean;
  rail?: RailKind;
  lift?: number;
}
export interface Slab {
  box: [number, number, number, number];
  up: readonly [number, number, number];
}
export const riseOf = ({ box: [x0, y0, x1, y1], up: [near, right, far] }: Slab, x: number, y: number): number =>
  near + ((right - near) * (x - x0)) / (x1 - x0) + ((far - near) * (y - y0)) / (y1 - y0);
export interface Door {
  at: Point;
  out: Point;
  level: number;
  street: number;
  to: string;
  half: number;
  run: number;
  thick?: number;
  open?: number;
  high?: number;
  head?: "flat" | "round" | "pointed";
  spring?: number;
  porch?: {
    deep: number;
    half: number;
    foot: number;
    bends?: (readonly [number, number])[];
    floors?: readonly Slab[];
    walls?: readonly Segment[];
  };
}
export interface Plan {
  name: string;
  half: number;
  doors: Door[];
  ramps: Ramp[];
  stories: Story[];
  outline: Point[][];
  look: { floor: string; floorTile: number; ceiling: string; bulkhead: string };
}
export interface Met {
  t: number;
  kind: "ground" | "wall";
  normal: Point;
  z: number;
}

interface Box {
  west: number;
  south: number;
  east: number;
  north: number;
}
const boxes = new WeakMap<Point[], Box>(),
  boxOf = (ring: Point[]): Box => {
    const had = boxes.get(ring);
    if (had) return had;
    const xs = ring.map((p) => p[0]),
      ys = ring.map((p) => p[1]),
      box = { west: Math.min(...xs), south: Math.min(...ys), east: Math.max(...xs), north: Math.max(...ys) };
    boxes.set(ring, box);
    return box;
  };
const crosses = (ring: Point[], x: number, y: number) => {
  const box = boxOf(ring);
  if (x < box.west || x > box.east || y < box.south || y > box.north) return false;
  let odd = false;
  for (let k = 0, j = ring.length - 1; k < ring.length; j = k, k += 1) {
    const a = ring[k],
      b = ring[j];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
  }
  return odd;
};
export const on = (plates: Plate[], x: number, y: number) =>
  plates.some((p) => crosses(p.outer, x, y) && !p.holes.some((h) => crosses(h, x, y)));

const HIGH = 3.5;
export const opened = (plan: Plan): Plan => {
  const top = Math.max(...plan.stories.map((s) => s.level)),
    within = (outer: Point[], h: Point[]) => h.filter(([x, y]) => crosses(outer, x, y)).length > h.length / 2;
  return {
    ...plan,
    stories: plan.stories
      .map((s) => ({ ...s, ceiling: Math.min(s.ceiling, s.floor + HIGH) }))
      .map((s) =>
        s.level === top
          ? {
              ...s,
              over: s.over.map((p) => ({
                outer: p.outer,
                holes: [
                  ...p.holes,
                  ...s.holes
                    .map((h) => h.outer)
                    .filter((h) => within(p.outer, h) && !p.holes.some((o) => within(o, h))),
                ],
              })),
            }
          : s,
      ),
  };
};

export const closing = (walls: readonly Segment[], corners: readonly Point[], most = 0.6): Segment[] => {
  const ends = [
      ...walls.flatMap(([ax, ay, bx, by]): Point[] => [
        [ax, ay],
        [bx, by],
      ]),
      ...corners,
    ],
    loose = ends.filter((p, k) => ends.every((q, j) => j === k || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.02)),
    out: Segment[] = [],
    used = new Set<Point>();
  for (const p of loose) {
    if (used.has(p)) continue;
    const mate = loose
      .filter((q) => q !== p && !used.has(q) && Math.hypot(p[0] - q[0], p[1] - q[1]) < most)
      .sort((a, b) => Math.hypot(p[0] - a[0], p[1] - a[1]) - Math.hypot(p[0] - b[0], p[1] - b[1]))[0];
    if (mate) {
      used.add(p).add(mate);
      out.push([...p, ...mate]);
    }
  }
  return out;
};

export const rules = (plan: Plan, sides: Record<number, Segment[]> = {}) => {
  const story = (level: number) => plan.stories.find((s) => s.level === level) as Story,
    fences = railingsOf(plan),
    edges = rowsOf(solidsOf(plan, sides));
  const ramp = (x: number, y: number, z: number) => {
    for (const r of plan.ramps) {
      const { u, side, long, ux, uy } = along(r, x, y);
      if (Math.abs(side) > (r.half ?? plan.half) || u < 0 || u > 1 || Math.abs(riseOn(plan, r, u) - z) > 0.9) continue;
      return { z: riseOn(plan, r, u), side, ux, uy, long, still: r.still === true };
    }
    return null;
  };
  const floors = plan.stories.map(({ floor, plates, rooms }) => ({
    floor,
    here: (x: number, y: number): boolean => on(plates, x, y) || rooms.some((r) => !r.shut && on(r.floor, x, y)),
  }));
  const slopes = (x: number, y: number): number[] =>
    plan.ramps.flatMap((r) => {
      const { u, side } = along(r, x, y);
      return Math.abs(side) > (r.half ?? plan.half) || u < 0 || u > 1 ? [] : [riseOn(plan, r, u)];
    });
  const near = (z: number) => plan.stories.reduce((a, b) => (Math.abs(b.floor - z) < Math.abs(a.floor - z) ? b : a));
  const room = (x: number, y: number, z: number) => near(z).rooms.find((r) => !r.shut && on(r.floor, x, y)) ?? null;
  const ground = (x: number, y: number, z: number): number | null => {
    const r = ramp(x, y, z),
      s = near(z);
    if (r) return r.z;
    return on(s.plates, x, y) || room(x, y, z) ? s.floor : null;
  };
  const meet = (from: [number, number, number], way: [number, number, number], most = 70): Met | null => {
    let best: Met | null = null;
    const [ox, oy, oz] = from,
      [vx, vy, vz] = way;
    for (let k = 0; k < edges.length; k += 8) {
      const dx = edges[k + 2] - edges[k],
        dy = edges[k + 3] - edges[k + 1],
        cross = vx * dy - vy * dx;
      if (Math.abs(cross) < 1e-6) continue;
      const qx = edges[k] - ox,
        qy = edges[k + 1] - oy,
        t = (qx * dy - qy * dx) / cross,
        u = (qx * vy - qy * vx) / cross,
        z = oz + vz * t;
      if (t < 0.3 || t > (best?.t ?? most) || u < 0 || u > 1 || z < edges[k + 6] || z > edges[k + 6] + edges[k + 5])
        continue;
      const l = Math.hypot(dx, dy),
        side = cross > 0 ? -1 : 1;
      best = { t, kind: "wall", normal: [(dy / l) * side, (-dx / l) * side], z };
    }
    if (vz < 0)
      for (const s of plan.stories) {
        const t = (s.floor - oz) / vz;
        if (
          t > 0.3 &&
          t < (best?.t ?? most) &&
          (on(s.plates, ox + vx * t, oy + vy * t) ||
            s.rooms.some((r) => !r.shut && on(r.floor, ox + vx * t, oy + vy * t)))
        )
          best = { t, kind: "ground", normal: [0, 0], z: s.floor };
      }
    return best;
  };
  const straight = (from: Along, to: Point, end: number | null): boolean => unrailed(fences, ground, from, to, end);
  return { edges, ground, ...falling(floors, ground, slopes), ramp, near, room, meet, straight, story };
};
