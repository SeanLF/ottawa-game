import rules from "./life.json" with { type: "json" };

export interface Stop {
  line: number;
  k: number;
  x: number;
  y: number;
  ux: number;
  uy: number;
  left: number;
  right: number;
  level: number /** How many stops a line has that closes to a ring. */;
  round?: number;
}
export const STEP = 5;
export const lane = new Map<string, Stop>();
const named = (line: number, k: number) => `${line}:${k}`;
export const keep = (stops: readonly Stop[]): void => {
  for (const n of stops) lane.set(named(n.line, n.k), n);
};
export interface Ride {
  line: number;
  s: number;
  forth: boolean;
  side: number;
}
export interface At {
  x: number;
  y: number;
  z: number;
  face: number;
}
/** What stands at a stop. A hut is the number of its row in `kinds`, or -1. */
export interface Placed {
  side: 1 | -1;
  hut: number;
  bench: boolean;
  stairs: boolean;
  fire: boolean;
}
export const placed = ({ k: from, x, y, ux, uy }: Stop, o = 0): Placed => {
  const { stairs, huts, benches, fire, rests, rows, alone, kinds } = rules.winter,
    k = from + o,
    ways = k % stairs.every === stairs.at,
    sold = (n: number, first: number): number => (n < 0 ? -1 : (first + n) % kinds.length);
  let q = -1,
    near = alone + STEP;
  for (const [
    n,
    {
      at: [px, py],
    },
  ] of rests.entries()) {
    const far = Math.abs((x - px) * ux + (y - py) * uy);
    if (far <= near && Math.abs((y - py) * ux - (x - px) * uy) <= alone / 3) {
      near = far;
      q = n;
    }
  }
  if (q >= 0) {
    const {
        at: [px, py],
        side,
        as,
      } = rests[q],
      far = (x - px) * ux + (y - py) * uy;
    const part = Math.round(far / STEP) + o,
      row = rows[as as keyof typeof rows];
    return {
      side: side > 0 ? 1 : -1,
      hut: sold(row.huts.indexOf(part), q),
      bench: row.benches.includes(part),
      stairs: ways && Math.abs(part) > row.free,
      fire: row.fires.includes(part),
    };
  }
  const turn = Math.floor(k / huts.every);
  return {
    side: turn % 2 ? 1 : -1,
    hut: sold(huts.at.indexOf(k % huts.every), turn * huts.at.length),
    bench: k % benches.every === benches.at,
    stairs: ways,
    fire: k % huts.every === fire.at,
  };
};
export type Edges = [left: number, right: number];
export const wide = (stop: Stop) => stop.left + stop.right >= rules.winter.narrowest;
export const roundThings = (stop: Stop, edge: number): Edges => {
  const out: Edges = [edge, edge],
    { huts, benches } = rules.winter;
  if (wide(stop))
    for (const o of [-1, 0, 1]) {
      const p = placed(stop, o),
        at = p.side > 0 ? 0 : 1;
      if (p.hut >= 0) out[at] = Math.max(out[at], huts.clear);
      if (p.bench) out[at] = Math.max(out[at], benches.clear);
    }
  return out;
};
export const across = (stop: Stop, side: number, [left, right]: Edges): number => {
  const high = stop.left - left,
    low = right - stop.right;
  return high <= low ? (high + low) / 2 : (high + low) / 2 + (side * (high - low)) / 2;
};
const next = (known: ReadonlyMap<string, Stop>, { line, k, round }: Stop): Stop | undefined =>
  known.get(named(line, round ? (k + 1) % round : k + 1));
export const whereOn = (known: ReadonlyMap<string, Stop>, ride: Ride, edges: (stop: Stop) => Edges): At | null => {
  const k = Math.floor(ride.s),
    a = known.get(named(ride.line, k)),
    b = a && next(known, a);
  if (!a || !b) return null;
  const t = ride.s - k,
    side = ride.forth ? -ride.side : ride.side,
    spot = (n: Stop) => {
      const o = across(n, side, edges(n));
      return [n.x - n.uy * o, n.y + n.ux * o] as const;
    },
    [ax, ay] = spot(a),
    [bx, by] = spot(b),
    way = Math.atan2(by - ay, bx - ax);
  return {
    x: ax + (bx - ax) * t,
    y: ay + (by - ay) * t,
    z: a.level + (b.level - a.level) * t,
    face: ride.forth ? way : way + Math.PI,
  };
};
export const onward = (known: ReadonlyMap<string, Stop>, ride: Ride, metres: number): Ride => {
  const { round } = known.get(named(ride.line, Math.floor(ride.s))) ?? {},
    on = ride.s + ((ride.forth ? 1 : -1) * metres) / STEP,
    s = round ? (on + round) % round : on,
    stop = known.get(named(ride.line, Math.floor(s)));
  return stop && next(known, stop) ? { ...ride, s } : { ...ride, forth: !ride.forth };
};
