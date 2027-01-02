import { nearestIn, type Outlined } from "../base/core/outline-collision.ts";
import { nearestPoint } from "../base/core/solid-volume.ts";
import type { Point, Segment } from "../place/buildings/interiors/plan.ts";
import type { Solid } from "../place/buildings/interiors/solids.ts";
import type { Shell } from "../place/buildings/interiors/triangle-buffer.ts";

export type Spot = readonly [x: number, y: number, z: number];
export interface Triangle {
  at: readonly [Spot, Spot, Spot];
  west: number;
  east: number;
  south: number;
  north: number;
  low: number;
  high: number;
}
type Interval = [low: number, high: number];
type Fault =
  "solid below what is drawn" | "solid above what is drawn" | "drawn above what is solid" | "drawn and not solid";
export interface Difference {
  hall: string;
  what: string;
  fault: Fault;
  off: number;
}
export interface Made {
  what: string;
  drawn: Triangle[];
  elsewhere?: boolean;
}
export interface Place {
  hall: string;
  solids: (Solid & { elsewhere?: boolean })[];
  outlines: readonly Outlined[];
  made: Made[];
  floors: number[];
  stands: (x: number, y: number, z: number) => boolean;
  reached: ReadonlySet<number>;
}
export const GRAIN = 0.4,
  BROW = 1.7,
  BODY = 0.3;
const REACH = 0.2,
  HOLD = 0.4,
  WALL = 0.5,
  GAP = 1.1,
  LEAST = 0.1,
  CLOSE = 0.02,
  SLACK = 0.02,
  SIDE = 0.3,
  HEAD = 1.9,
  LID = 0.6,
  KNEE = 0.5,
  SHORT = 0.3,
  ENDS = [0.1, 0.9],
  FLAT = 0.5,
  CUTS = [0.6, 1.1, 1.6],
  PLACES = [0.2, 0.5, 0.8];

export const trianglesOf = ({ at, index }: Pick<Shell, "at" | "index">): Triangle[] => {
  const spot = (k: number): Spot => [at[k * 3], -at[k * 3 + 2], at[k * 3 + 1]];
  return Array.from({ length: index.length / 3 }, (_, k) => {
    const [a, b, c] = [spot(index[k * 3]), spot(index[k * 3 + 1]), spot(index[k * 3 + 2])];
    return {
      at: [a, b, c],
      west: Math.min(a[0], b[0], c[0]),
      east: Math.max(a[0], b[0], c[0]),
      south: Math.min(a[1], b[1], c[1]),
      north: Math.max(a[1], b[1], c[1]),
      low: Math.min(a[2], b[2], c[2]),
      high: Math.max(a[2], b[2], c[2]),
    };
  });
};
const binOf = (x: number, y: number): number => (Math.floor(x) + 4096) * 8192 + Math.floor(y) + 4096;
const spread = (all: readonly Triangle[], solids: readonly Solid[]) => {
  const bins = new Map<number, Triangle[]>();
  for (const { line } of solids) {
    const [ax, ay, bx, by] = line,
      long = Math.hypot(bx - ax, by - ay) || 1;
    for (const u of [...ENDS, ...PLACES])
      for (const d of [0, -SIDE, SIDE, -SIDE * 2, SIDE * 2])
        bins.set(binOf(ax + (bx - ax) * u + ((by - ay) / long) * d, ay + (by - ay) * u - ((bx - ax) / long) * d), []);
  }
  for (const t of all)
    for (let x = Math.floor(t.west - WALL); x <= Math.floor(t.east + WALL); x += 1)
      for (let y = Math.floor(t.south - WALL); y <= Math.floor(t.north + WALL); y += 1) bins.get(binOf(x, y))?.push(t);
  return (x: number, y: number): readonly Triangle[] => bins.get(binOf(x, y)) ?? [];
};
const slice = (t: Triangle, [x, y]: Point, [tx, ty]: Point, reach: number): Interval | null => {
  if (t.west > x + reach || t.east < x - reach || t.south > y + reach || t.north < y - reach) return null;
  const cuts: Point[] = [];
  for (let k = 0; k < 3; k += 1) {
    const [a, b] = [t.at[k], t.at[(k + 1) % 3]],
      from = (a[0] - x) * tx + (a[1] - y) * ty,
      to = (b[0] - x) * tx + (b[1] - y) * ty;
    if (from < 0 === to < 0) continue;
    const u = from / (from - to);
    cuts.push([(a[0] + (b[0] - a[0]) * u - x) * ty - (a[1] + (b[1] - a[1]) * u - y) * tx, a[2] + (b[2] - a[2]) * u]);
  }
  if (cuts.length < 2) return null;
  const [[d0, z0], [d1, z1]] = cuts,
    at = (d: number): number => (d1 === d0 ? z0 : z0 + ((z1 - z0) * (d - d0)) / (d1 - d0)),
    low = Math.max(-reach, Math.min(d0, d1)),
    high = Math.min(reach, Math.max(d0, d1));
  if (low > high) return null;
  return d0 === d1 ? [Math.min(z0, z1), Math.max(z0, z1)] : [Math.min(at(low), at(high)), Math.max(at(low), at(high))];
};
const topOf = (all: readonly Interval[], foot: number): number =>
  [...all]
    .sort((a, b) => a[0] - b[0])
    .reduce((top, [low, high]) => (high > top && low <= top + GAP ? high : top), foot + 0.01);
const over = (all: Iterable<Triangle>, x: number, y: number, least: number): number => {
  let best = Infinity;
  for (const t of all) {
    if (t.high < least || t.low > best || t.west > x || t.east < x || t.south > y || t.north < y) continue;
    const [a, b, c] = t.at,
      d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]),
      u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d,
      v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d;
    if (!(u >= 0 && v >= 0 && u + v <= 1)) continue;
    const z = u * a[2] + v * b[2] + (1 - u - v) * c[2];
    if (z >= least && z < best) best = z;
  }
  return best;
};
export const cellOf = (x: number, y: number, z: number): number =>
  ((Math.round(z * 2) + 512) * 8192 + Math.round(x / GRAIN) + 4096) * 8192 + Math.round(y / GRAIN) + 4096;
const median = (all: readonly number[]): number => [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)];
const awayFrom = ([ax, ay, bx, by]: Segment, [x, y]: Point): number => {
  const [a, b] = nearestPoint([ax, ay], [bx, by], x, y);
  return Math.hypot(a - x, b - y);
};
type Note = (what: string, fault: Fault, off: number) => void;

interface Look {
  near: (x: number, y: number) => readonly Triangle[];
  own: readonly Solid[];
  stands: Place["stands"];
  reach: number;
}
const roofOver = ({ near, stands }: Look, [x, y]: Point, [tx, ty]: Point, foot: number, from: number): number => {
  const above = (d: number): number => {
    const [p, q] = [x + ty * d, y - tx * d];
    return over(near(p, q), p, q, Math.max(from - LID, foot + HEAD));
  };
  return Math.max(
    -Infinity,
    ...[-SIDE, SIDE].filter((d) => stands(x + ty * d, y - tx * d, foot)).map((d) => Math.min(above(d), above(d * 2))),
  );
};
const compared = (look: Look, s: Solid, at: Point, way: Point): Record<"more" | "less" | "under", number> => {
  const cuts = look.near(...at).flatMap((t): Interval[] => {
      const cut = slice(t, at, way, look.reach);
      return cut ? [cut] : [];
    }),
    drawn = topOf(cuts, s.foot),
    held = topOf(
      look.own.flatMap((o): Interval[] => (awayFrom(o.line, at) < HOLD ? [[o.foot, o.foot + o.tall]] : [])),
      s.foot,
    ),
    roof = (from: number): number => roofOver(look, at, way, s.foot, from),
    starts = Math.min(...cuts.filter(([low, high]) => high > s.foot + LEAST && low <= drawn).map(([low]) => low));
  return {
    more: Math.min(s.foot + s.tall, roof(drawn)) - drawn,
    less: Math.min(drawn, roof(held)) - held,
    under: starts < s.foot + s.tall ? starts - s.foot : 0,
  };
};
const touching = (all: readonly Solid[], [ax, ay, bx, by]: Segment): Solid[] =>
  all.filter(
    ({ line: [cx, cy, dx, dy] }) =>
      Math.min(cx, dx) < Math.max(ax, bx) + HOLD &&
      Math.max(cx, dx) > Math.min(ax, bx) - HOLD &&
      Math.min(cy, dy) < Math.max(ay, by) + HOLD &&
      Math.max(cy, dy) > Math.min(ay, by) - HOLD,
  );
const heights = ({ solids, made, stands }: Place, note: Note): void => {
  const near = spread(
    made.flatMap((m) => m.drawn),
    solids,
  );
  for (const s of solids) {
    const [ax, ay, bx, by] = s.line,
      long = Math.hypot(bx - ax, by - ay);
    if (long < 0.02 || s.tall < LEAST || s.elsewhere) continue;
    const look = { near, own: touching(solids, s.line), stands, reach: s.kind === "wall" ? WALL : REACH },
      place = (u: number) =>
        compared(look, s, [ax + (bx - ax) * u, ay + (by - ay) * u], [(bx - ax) / long, (by - ay) / long]),
      at = (long < SHORT ? [0.5] : PLACES).map(place),
      joint = at.some((p) => p.under > LEAST) ? ENDS.map(place) : [];
    note(s.kind, "solid above what is drawn", median(at.map((p) => p.more)));
    note(s.kind, "drawn above what is solid", median(at.map((p) => p.less)));
    note(s.kind, "solid below what is drawn", Math.min(...[...at, ...joint].map((p) => p.under)));
  }
};
const between = (a: Spot, b: Spot, u: number): Spot => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
  a[2] + (b[2] - a[2]) * u,
];
const run = (a: Spot, b: Spot): Spot[] => {
  const many = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / GRAIN));
  return Array.from({ length: many + 1 }, (_, k) => between(a, b, k / many));
};
const levelCut = ({ at }: Triangle, z: number): Spot[] =>
  at.flatMap((a, k) => {
    const b = at[(k + 1) % 3];
    return a[2] < z === b[2] < z ? [] : [between(a, b, (z - a[2]) / (b[2] - a[2]))];
  });
const spotsOf = (t: Triangle, foot: number): Spot[] => {
  const [a, b, c] = t.at;
  if (t.high - t.low > FLAT)
    return CUTS.flatMap((up) => {
      const cut = levelCut(t, foot + up);
      return cut.length === 2 ? run(cut[0], cut[1]) : [];
    });
  if (t.east - t.west < GRAIN && t.north - t.south < GRAIN) return a[2] > foot + KNEE && a[2] < foot + BROW ? [a] : [];
  const all = run(a, b).flatMap((p) => run(p, c));
  return all.filter(([, , z]) => z > foot + KNEE && z < foot + BROW);
};
const insideOf = (drawn: readonly Triangle[], foot: number, reached: ReadonlySet<number>): Spot[] => {
  const cells = new Map<number, Spot>();
  for (const t of drawn)
    if (t.low < foot + BROW && t.high > foot + KNEE)
      for (const p of spotsOf(t, foot)) {
        const key = cellOf(p[0], p[1], foot);
        if (reached.has(key)) cells.set(key, p);
      }
  return [...cells.values()];
};
const loose = ({ solids, outlines, made, floors, reached }: Place, note: Note): void => {
  for (const foot of floors) {
    const stood = outlines.filter((one) => Math.abs(one.base - foot) < 1),
      walls = solids.filter((s) => s.foot < foot + BROW && s.foot + s.tall > foot + KNEE),
      deep = ([x, y]: Spot): number =>
        Math.min(
          ...stood
            .filter((one) => Math.hypot(one.x - x, one.y - y) < one.reach + BODY * 2)
            .map((one) => nearestIn(one, x, y).far),
          ...walls.map(({ line }) => awayFrom(line, [x, y])),
        ) - BODY;
    for (const { what, drawn, elsewhere } of made) {
      if (elsewhere) continue;
      const inner = insideOf(drawn, foot, reached);
      if (inner.length) note(what, "drawn and not solid", Math.max(...inner.map(deep)));
    }
  }
};
export const differences = (place: Place): Difference[] => {
  const out: Difference[] = [],
    note: Note = (what, fault, off) => {
      if (off > CLOSE) out.push({ hall: place.hall, what, fault, off });
    };
  heights(place, note);
  loose(place, note);
  return out;
};
export type Known = Record<string, [off: number, count: number]>;
export const grouped = (all: readonly Difference[]): Known => {
  const out: Known = {};
  for (const { hall, what, fault, off } of [...all].sort((a, b) => b.off - a.off)) {
    if (off < LEAST) continue;
    const name = `${hall}, ${what}: ${fault}`;
    out[name] = [out[name]?.[0] ?? Math.ceil(off * 100) / 100, (out[name]?.[1] ?? 0) + 1];
  }
  return out;
};
export const against = (found: Known, known: Known): string[] => [
  ...Object.entries(found).flatMap(([name, [off, count]]) => {
    const was = known[name];
    if (!was) return [`${name}, ${off} m, ${count} times: new, make the drawing and the solid agree`];
    if (off > was[0] + SLACK || count > was[1]) return [`${name} grew to ${off} m, ${count} times`];
    return off < was[0] - SLACK || count < was[1] ? [`${name}: lower the row to [${off}, ${count}]`] : [];
  }),
  ...Object.keys(known).flatMap((name) => (found[name] ? [] : [`${name} is gone: remove the row`])),
];
