import type { Court } from "./court.ts";
import type { Put } from "./furnish.ts";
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
  once?: string[] /** What stands in it, when a rule of its own has decided that. */;
  puts?: readonly Put[] /** The most people in line at its till. */;
  line?: number /** The tiles, doorways and mirrors of a washroom. */;
  fitted?: Fitted /** It was shut before: in the winter garden the others keep the uses they had, and it takes one that is left. */;
  late?: boolean;
}
/** Words on a board: where it hangs, the side they are read from, and its lower and upper edge over the floor. */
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
  rails: Segment[];
  rooms: Room[];
  ways: number[][];
  labels?: Label[];
}
export interface Ramp {
  levels: [number, number];
  low: Point;
  high: Point /** Half its width, where it is not an escalator of the usual size. */;
  half?: number /** A stair that does not move and has no belt in the middle. */;
  still?: boolean /** One can walk round it, and under it as far as there is room for his head. */;
  free?: boolean /** It is a block down to the floor that it starts from. */;
  block?: boolean;
}
/** A flat floor that may slope: its box, and its height at the near left corner, the near right one and the far left one. */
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
  run: number /** Half the width between the posts and the height of the doorway, where it is not a glass door of the usual size. */;
  open?: number;
  high?: number /** The roofed way before it, on which the walls of the city do not hold him: metres deep, half its width, and the ground at its edge. */;
  porch?: {
    deep: number;
    half: number;
    foot: number /** Where the way out bends, as on a flight of steps: metres out from the door, and the height there over the street of the door. */;
    bends?: (readonly [
      number,
      number,
    ])[] /** Steps and landings that lead to it, and what holds him on them, in the frame of the house: to the right of who walks in, and into the house from the door. Heights over the street of the door. */;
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
/** Everybody in the halls asks this several times a frame, so it makes nothing new and looks at the box of the ring first. */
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
/** The plan with the ceilings at the height of a real hall, and that of the top floor cut open above the openings in its floor, so that daylight falls down to the lowest hall. */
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

/** Short walls between loose wall ends that nearly meet, also with the corners of a door bay, so that nobody looks out through a crack. */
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

const along = (r: Ramp, x: number, y: number) => {
  const dx = r.high[0] - r.low[0],
    dy = r.high[1] - r.low[1],
    long = Math.hypot(dx, dy),
    ux = dx / long,
    uy = dy / long,
    a = x - r.low[0],
    b = y - r.low[1];
  return { u: (a * ux + b * uy) / long, side: a * uy - b * ux, long, ux, uy };
};

export const rules = (plan: Plan, sides: Record<number, Segment[]> = {}) => {
  const story = (level: number) => plan.stories.find((s) => s.level === level) as Story,
    STEPS = 9,
    GLASS = 3,
    HEAD = 2.1;
  const rise = (r: Ramp, u: number) => {
    const a = story(r.levels[0]).floor,
      b = story(r.levels[1]).floor;
    return a + (b - a) * Math.max(0, Math.min(1, u));
  };
  const list: number[] = [];
  const wall = ([ax, ay, bx, by]: Segment, base: number, tall: number) => list.push(ax, ay, bx, by, 0.3, tall, base, 0);
  for (const s of plan.stories) {
    const tall = s.ceiling - s.floor;
    for (const w of s.walls) wall(w, s.floor, tall);
    for (const w of [...s.rails, ...(s.level in sides ? sides[s.level] : [])]) wall(w, s.floor, GLASS);
    for (const r of s.rooms)
      for (const w of r.shut ? r.front : [...r.solid, ...r.glass, ...(r.fitted?.holds ?? [])]) wall(w, s.floor, tall);
  }
  for (const r of plan.ramps) {
    const { long, ux, uy } = along(r, 0, 0),
      half = r.half ?? plan.half,
      spot = (u: number, side: number): Point => [
        r.low[0] + ux * u * long + uy * side,
        r.low[1] + uy * u * long - ux * side,
      ];
    for (const side of [-half, half])
      for (let k = 0; k < STEPS; k += 1)
        wall([...spot(k / STEPS, side), ...spot((k + 1) / STEPS, side)], rise(r, (k + 0.5) / STEPS), 2.4);
    if (!r.still) wall([...spot(0.5, -half), ...spot(0.5, half)], rise(r, 0), 1.9);
    if (r.free) {
      const foot = rise(r, 0),
        under = r.block ? 1 : Math.min(1, HEAD / (rise(r, 1) - foot));
      for (const side of [-half, half])
        for (let k = 0; k < STEPS && k / STEPS < under; k += 1)
          wall([...spot(k / STEPS, side), ...spot((k + 1) / STEPS, side)], foot, rise(r, k / STEPS) - foot);
      wall([...spot(under, -half), ...spot(under, half)], foot, HEAD - 0.6);
    }
  }
  const edges = new Float32Array(list);
  const ramp = (x: number, y: number, z: number) => {
    for (const r of plan.ramps) {
      const { u, side, long, ux, uy } = along(r, x, y);
      if (Math.abs(side) > (r.half ?? plan.half) || u < 0 || u > 1 || Math.abs(rise(r, u) - z) > 0.9) continue;
      return { z: rise(r, u), side, ux, uy, long, still: r.still === true };
    }
    return null;
  };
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
  return { edges, ground, ramp, near, room, meet, story };
};
