import { away } from "./court.ts";
import type { Put } from "./furnish.ts";
import { KERB, type Reach, type Tree, WATER } from "./grove.ts";
import type { Guest } from "./guests.ts";
import { on, type Plan, type Point, type Segment, type Story } from "./plan.ts";

type Isle = "play" | "music" | "tables" | "bed" | "stall";
export interface Island {
  kind: Isle;
  x: number;
  y: number;
  z: number;
  r: number;
  turn: number;
  number: number;
}
type Spot = [x: number, y: number, z: number];
interface Leg {
  from: Spot;
  to: Spot;
  secs: number;
  act: string;
}
export interface Mover {
  legs: Leg[];
  total: number;
  at: number;
}
const WIDE: Record<Isle, number> = { play: 3.5, music: 3.1, tables: 2.6, bed: 2.2, stall: 2 };
const PASS = 1.6,
  AMPLE = 5,
  GATE = 5,
  MOST = 18,
  SPREAD = 18,
  STEP = 0.8,
  FIRST: Isle[] = ["play", "music", "tables"],
  THEN: Isle[] = ["bed", "tables", "stall", "bed", "stall"],
  MARKET = ["stall_bakery", "stall_orchard", "stall_flowers"],
  RACE = 2.1;
const near = ([ax, ay, bx, by]: Segment, x: number, y: number) => {
  const dx = bx - ax,
    dy = by - ay,
    u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * u, y - ay - dy * u);
};
const from = (p: { x: number; y: number; turn: number }, a: number, b: number): Point => [
  p.x - Math.sin(p.turn) * a + Math.cos(p.turn) * b,
  p.y + Math.cos(p.turn) * a + Math.sin(p.turn) * b,
];
/** Whether something with this month belongs to the present one: a plain month is only then, a negative one is every month but that. */
export const due = (month: number | undefined, now: number): boolean =>
  month === undefined || (month > 0 ? now === month : now !== -month);
/** What stands in the wide places of a hall: a play place, a piano, long tables, planted beds, stalls in December. It stops after every column of the search, so that a frame can come in between. */
export const search = function* (
  s: Story,
  plan: Plan,
  trees: readonly Tree[],
  water: readonly Reach[],
): Generator<"more", Island[]> {
  const hard: Segment[] = [...s.walls, ...s.rails, ...s.rooms.flatMap((r) => r.front)],
    ramps = plan.ramps.filter((r) => r.levels.includes(s.level)).map((r): Segment => [...r.low, ...r.high]),
    gates = plan.doors.filter((d) => d.level === s.level),
    paths: Segment[] = s.ways
      .filter((w) => w[0] === 1)
      .flatMap((w) => {
        const l: Segment[] = [];
        for (let k = 6; k < w.length; k += 2) l.push([w[k - 2], w[k - 1], w[k], w[k + 1]]);
        return l;
      });
  const xs = s.plates.flatMap((p) => p.outer.map((q) => q[0])),
    ys = s.plates.flatMap((p) => p.outer.map((q) => q[1])),
    above = plan.stories.find((o) => o.level === s.level + 1)?.holes ?? [],
    spots: { x: number; y: number; room: number; bright: number }[] = [],
    out: Island[] = [];
  const least = (list: number[]) => list.reduce((a, b) => Math.min(a, b), 99);
  /** Nothing further off than this changes the choice, so every column looks only at what is near it. */
  const edges = [
    ...hard.map((e) => ({ e, pad: PASS })),
    ...ramps.map((e) => ({ e, pad: plan.half + PASS })),
    ...paths.map((e) => ({ e, pad: 0.3 })),
  ].map(({ e, pad }) => ({ e, pad, from: Math.min(e[0], e[2]) - pad - AMPLE, to: Math.max(e[0], e[2]) + pad + AMPLE }));
  const rounds = [
    ...gates.map((g) => ({ x: g.at[0], y: g.at[1], pad: GATE })),
    ...trees.filter((t) => t.z === s.floor).map((t) => ({ x: t.x, y: t.y, pad: t.r + 1.2 })),
    ...water.flatMap((r) => r.line.map(([x, y]) => ({ x, y, pad: WATER + KERB + 1.2 }))),
  ];
  for (let x = Math.min(...xs); x < Math.max(...xs); x += STEP) {
    yield "more";
    const beside = edges.filter((o) => x > o.from && x < o.to),
      about = rounds.filter((o) => Math.abs(o.x - x) < o.pad + AMPLE);
    for (let y = Math.min(...ys); y < Math.max(...ys); y += STEP) {
      let room = AMPLE;
      for (const o of about) room = Math.min(room, Math.hypot(o.x - x, o.y - y) - o.pad);
      for (let k = 0; k < beside.length && room > WIDE.stall; k += 1)
        room = Math.min(room, near(beside[k].e, x, y) - beside[k].pad);
      if (room > WIDE.stall && on(s.plates, x, y)) room = Math.min(room, away(s, x, y) - PASS);
      else continue;
      if (room > WIDE.stall) spots.push({ x, y, room, bright: on(above, x, y) ? 4 : 0 });
    }
  }
  for (let n = 0; n < MOST; n += 1) {
    yield "more";
    const kind = n < FIRST.length ? FIRST[n] : THEN[(n - FIRST.length) % THEN.length],
      r = WIDE[kind];
    let at: (typeof spots)[number] | null = null,
      best = -1;
    for (const p of spots) {
      if (p.room < r) continue;
      const alone = least(out.map((o) => Math.hypot(o.x - p.x, o.y - p.y) - o.r - r)),
        score = Math.min(alone, SPREAD) * 0.6 + p.room + p.bright;
      if (alone > PASS && score > best) {
        best = score;
        at = p;
      }
    }
    if (!at) {
      if (kind === "stall") break;
      continue;
    }
    const path = paths.reduce<{ far: number; e: Segment | null }>(
        (a, e) => {
          const far = near(e, at.x, at.y);
          return far < a.far ? { far, e } : a;
        },
        { far: 1e9, e: null },
      ).e,
      mid: Point = path ? [(path[0] + path[2]) / 2, (path[1] + path[3]) / 2] : [at.x + 1, at.y],
      along = path ? Math.atan2(path[3] - path[1], path[2] - path[0]) : 0,
      side =
        Math.sign(Math.cos(along + Math.PI / 2) * (mid[0] - at.x) + Math.sin(along + Math.PI / 2) * (mid[1] - at.y)) ||
        1;
    out.push({ kind, x: at.x, y: at.y, z: s.floor, r, turn: along + (Math.PI / 2) * side, number: out.length });
  }
  return out;
};
const put = (id: string, p: Point, z: number, turn: number, w: number, d: number, more: Partial<Put> = {}): Put => ({
  id,
  x: p[0],
  y: p[1],
  z,
  turn,
  r: Math.min(0.75, Math.max(w, d) / 2),
  w,
  d,
  ...more,
});
/** The things that belong to an island. */
export const laid = (i: Island): Put[] => {
  if (i.kind === "play")
    return [
      put("playhouse", from(i, -0.5, 0), i.z, i.turn, 2, 1.5),
      put("bench", from(i, -1.2, 3), i.z, i.turn + Math.PI, 1.8, 0.5),
      put("bench", from(i, 1.2, 3), i.z, i.turn + Math.PI, 1.8, 0.5),
    ];
  if (i.kind === "music")
    return [
      put("piano", from(i, 0, -1), i.z, i.turn, 1.5, 0.7),
      ...[-1, 0, 1].map((k) =>
        put("bench", from(i, k * 2.1, 2.5 - Math.abs(k) * 0.5), i.z, i.turn + Math.PI + k * 0.4, 1.8, 0.5),
      ),
    ];
  if (i.kind === "tables") return [-1, 1].map((k) => put("long_table", from(i, 0, k * 1.35), i.z, i.turn, 3.2, 1.84));
  if (i.kind === "stall")
    return [
      put(MARKET[(i.number + Math.round(i.x)) % MARKET.length], [i.x, i.y], i.z, i.turn, 3.44, 3.1, { month: 12 }),
      put("planter", [i.x, i.y], i.z, i.turn, 1.2, 1.1, { month: -12 }),
    ];
  return [put("tree_bed", [i.x, i.y], i.z, i.number * 1.7, 0.3, 0.3, { r: i.r, size: 0.9 + (i.number % 3) * 0.12 })];
};
/** Who sits, stands and listens on an island. */
export const met = (i: Island): Guest[] => {
  const one = (p: Point, face: number, act: Guest["act"], who?: "child"): Guest => ({
    x: p[0],
    y: p[1],
    z: i.z,
    face,
    act,
    r: 0.27,
    ...(who && { who }),
  });
  if (i.kind === "music")
    return [
      { ...one(from(i, 0, -0.42), i.turn + Math.PI, "sit"), always: true },
      ...[-1.9, -1.1, 1.2, 2].map((a, k) =>
        one(
          from(i, a, 0.9 + (k % 2) * 0.5),
          Math.atan2(from(i, 0, -1)[1] - from(i, a, 1)[1], from(i, 0, -1)[0] - from(i, a, 1)[0]),
          k % 2 ? "hear" : "stand",
          k === 2 ? "child" : undefined,
        ),
      ),
    ];
  if (i.kind === "play")
    return [
      one(from(i, -2.5, 1.3), i.turn + 0.7, "talk", "child"),
      one(from(i, -1.9, 1.7), i.turn + 0.7 + Math.PI, "hear", "child"),
      one(from(i, 2.6, -1.6), i.turn + 2.2, "stand", "child"),
    ];
  if (i.kind === "stall")
    return [
      [-0.9, 2.05],
      [0.5, 2.15],
      [1.3, 2.35],
    ].map(([a, b], k) => ({
      ...one(from(i, a, b), i.turn + Math.PI + (k - 1) * 0.3, k === 1 ? "talk" : "stand"),
      month: 12,
    }));
  if (i.kind === "bed")
    return [0.4, 1.1, 2.9, 4.4, 4.75]
      .filter((_, k) => (k + i.number) % 3)
      .map((a) =>
        one(
          [i.x + Math.cos(a + i.number) * (i.r - 0.22), i.y + Math.sin(a + i.number) * (i.r - 0.22)],
          a + i.number,
          "sit",
        ),
      );
  return [];
};
const loop = (
  spots: [a: number, b: number, z: number, secs: number, act: string][],
  i: { x: number; y: number; z: number; turn: number },
  at: number,
): Mover => {
  const legs = spots.map(([a, b, z], k): Leg => {
      const [c, d, w, secs, act] = spots[(k + 1) % spots.length];
      return { from: [...from(i, a, b), i.z + z], to: [...from(i, c, d), i.z + w], secs, act };
    }),
    total = legs.reduce((s, l) => s + l.secs, 0);
  return { legs, total, at: at * total };
};
/** Children who climb, slide and run back around a play house, and two who race around it. */
export const playing = (i: Island): Mover[] => {
  if (i.kind !== "play") return [];
  const home = put("playhouse", from(i, -0.5, 0), i.z, i.turn, 2, 1.5),
    run = (m: number) => m / RACE,
    slide: Parameters<typeof loop>[0] = [
      [-1.42, 0, 0, run(1.7), "jog"],
      [-0.72, 0, 1.08, 2, "walk"],
      [0.62, 0, 1.08, 1.5, "walk"],
      [0.86, 0, 0.72, 0.5, "sit"],
      [1.8, 0, 0.02, 1, "sit"],
      [2.05, -0.5, 0, 0.5, "jog"],
      [1.1, -1.75, 0, run(1.6), "jog"],
      [-1.2, -1.75, 0, run(2.3), "jog"],
    ];
  const ring = Array.from({ length: 10 }, (_, k): Parameters<typeof loop>[0][number] => {
    const a = (k / 10) * Math.PI * 2;
    return [Math.cos(a) * 2.75, Math.sin(a) * 2.2, 0, run((2.48 * Math.PI * 2) / 10), "jog"];
  });
  return [...[0, 0.3, 0.62].map((t) => loop(slide, home, t)), ...[0, 0.13].map((t) => loop(ring, home, t))];
};
/** Where somebody on a round is now. */
export const where = (
  { legs, total, at }: Mover,
  t: number,
): { x: number; y: number; z: number; face: number; leg: number } => {
  let left = (((t + at) % total) + total) % total,
    k = 0;
  while (k < legs.length - 1 && left > legs[k].secs) {
    left -= legs[k].secs;
    k += 1;
  }
  const { from: a, to: b, secs } = legs[k],
    u = Math.min(1, left / secs);
  return {
    x: a[0] + (b[0] - a[0]) * u,
    y: a[1] + (b[1] - a[1]) * u,
    z: a[2] + (b[2] - a[2]) * u,
    face: Math.atan2(b[1] - a[1], b[0] - a[0]),
    leg: k,
  };
};
