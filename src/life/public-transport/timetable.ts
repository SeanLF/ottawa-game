import { wrap } from "../../base/core/angle-wrap.ts";
import rules from "./rules.json" with { type: "json" };
import { sunk } from "./tunnel-cover.ts";

export interface Raw {
  day: string;
  like: string;
  note: string;
  routes: string[];
  signs: string[];
  stops: [x: number, y: number, name: string, code: string][];
  paths: { at: number[]; z?: number[]; low?: number[]; up: number[]; under: number[] }[];
  runs: number[][];
  trips: number[][];
}
export interface Path {
  at: Float64Array;
  far: Float64Array;
  ease: Float64Array;
  kind: Uint8Array;
  long: number;
  z: Float64Array | null;
  low: Float64Array | null;
}
export interface Trip {
  id: number;
  path: number;
  route: number;
  sign: number;
  stops: number[];
  dist: Float64Array;
  times: Float64Array;
  from: number;
  to: number;
  how: How;
}
export interface Spot {
  x: number;
  y: number;
  dx: number;
  dy: number;
  kind: number;
}
export interface Moment {
  s: number;
  v: number;
  stop: number;
  door: number;
}
export interface Timetable {
  note: string;
  routes: string[];
  signs: string[];
  stops: Raw["stops"];
  trips: Trip[];
  path: (k: number) => Path;
}
export const GROUND = 0,
  BRIDGE = 1,
  TUNNEL = 2;
export interface How {
  bend: number;
  grain: number;
  stand: { most: number; least: number; share: number; cruise: number; early: number; after: number };
  door: { open: number; slow: number; shut: number; need: number };
  ride: { ramp: number; side: number; slowest: number; top: number };
}
export const TRAIN: How = rules.train;
const BUS: How = rules;

const seek = (list: ArrayLike<number>, v: number): number => {
  let a = 1,
    b = list.length - 1;
  while (a < b) {
    const m = (a + b) >> 1;
    if (list[m] < v) a = m + 1;
    else b = m;
  }
  return a;
};
const read = (list: ArrayLike<number>, by: ArrayLike<number>, v: number): number => {
  const k = seek(by, v),
    l = by[k] - by[k - 1];
  return list[k - 1] + (list[k] - list[k - 1]) * (l > 0 ? Math.max(0, Math.min(1, (v - by[k - 1]) / l)) : 1);
};
const summed = (steps: number[] | undefined, by: number): Float64Array | null => {
  if (!steps) return null;
  const out = new Float64Array(steps.length);
  let sum = 0;
  steps.forEach((d, k) => {
    sum += d;
    out[k] = sum / by;
  });
  return out;
};
const dense = (
  { at, z, low, up, under }: Raw["paths"][number],
  grain: number,
): { at: number[]; z: Float64Array | null; low: Float64Array | null; kind: number[] } => {
  const flat: number[] = [],
    high = summed(z, 100),
    floor = summed(low, 10),
    marks: number[] = new Array(at.length / 2).fill(GROUND),
    out = { at: [] as number[], z: [] as number[], low: [] as number[], kind: [] as number[] };
  for (let k = 0; k < at.length; k += 1) flat.push(at[k] / 10 + (k > 1 ? flat[k - 2] : 0));
  for (const [list, mark] of [
    [up, BRIDGE],
    [under, TUNNEL],
  ] as const)
    for (let k = 0; k < list.length; k += 2) marks.fill(mark, list[k], list[k + 1]);
  marks.forEach((mark, k) => {
    const cuts = k
        ? Math.max(1, Math.ceil(Math.hypot(flat[k * 2] - flat[k * 2 - 2], flat[k * 2 + 1] - flat[k * 2 - 1]) / grain))
        : 1,
      mix = (list: ArrayLike<number>, i: number, size: number, u: number) =>
        k ? list[i - size] + (list[i] - list[i - size]) * u : list[i];
    for (let c = 1; c <= cuts; c += 1) {
      const u = c / cuts;
      out.at.push(mix(flat, k * 2, 2, u), mix(flat, k * 2 + 1, 2, u));
      if (high) out.z.push(mix(high, k, 1, u));
      if (floor) out.low.push(mix(floor, k, 1, u));
      out.kind.push(u < 0.5 ? marks[k - 1] : mark);
    }
  });
  return { at: out.at, z: high && Float64Array.from(out.z), low: floor && Float64Array.from(out.low), kind: out.kind };
};
const pathOf = (raw: Raw["paths"][number], { ride, stand, bend: reach, grain }: How): Path => {
  const { z: laid, low, ...line } = dense(raw, grain),
    n = line.kind.length,
    at = Float64Array.from(line.at),
    far = new Float64Array(n),
    ease = new Float64Array(n),
    kind = Uint8Array.from(line.kind),
    bend = new Float64Array(n),
    pace = new Float64Array(n),
    change = (k: number, from: number) =>
      Math.min(
        pace[k],
        Math.sqrt(pace[from] ** 2 + (2 * ride.ramp * Math.abs(far[k] - far[from])) / stand.cruise ** 2),
      );
  for (let k = 1; k < n; k += 1)
    far[k] = far[k - 1] + Math.hypot(at[k * 2] - at[k * 2 - 2], at[k * 2 + 1] - at[k * 2 - 1]);
  const z = laid && low ? sunk({ far, z: laid, low, under: line.kind.map((mark) => mark === TUNNEL) }) : laid;
  const turn = (k: number, r: number) => {
    const a = seek(far, far[k] - r) - 1,
      b = seek(far, far[k] + r),
      h = (p: number, q: number) => Math.atan2(at[q * 2 + 1] - at[p * 2 + 1], at[q * 2] - at[p * 2]),
      d = h(k, b) - h(a, k);
    return k > a && b > k ? Math.abs(wrap(d)) / ((far[b] - far[a]) / 2) : 0;
  };
  for (let k = 0; k < n; k += 1) bend[k] = turn(k, reach);
  for (let k = 0; k < n; k += 1)
    pace[k] = Math.max(
      ride.slowest,
      Math.min(1, Math.sqrt(ride.side / Math.max(bend[k], bend[Math.max(0, k - 1)], 1e-4)) / stand.cruise),
    );
  for (let k = 1; k < n; k += 1) pace[k] = change(k, k - 1);
  for (let k = n - 2; k >= 0; k -= 1) pace[k] = change(k, k + 1);
  for (let k = 1; k < n; k += 1)
    ease[k] = ease[k - 1] + (far[k] - far[k - 1]) / Math.min(1, (pace[k] + pace[k - 1]) / 2);
  return { at, far, ease, kind, long: far[n - 1], z, low };
};
export const open = (raw: Omit<Raw, "day" | "like" | "note"> & { note?: string }, how = BUS): Timetable => {
  const paths: Path[] = [],
    path = (k: number) => (paths[k] ??= pathOf(raw.paths[k], how));
  const trips = raw.trips.map(([run, , id, start, ...gaps]): Trip => {
    const [p, route, sign, ...calls] = raw.runs[run],
      dist = new Float64Array(calls.length / 2),
      times = new Float64Array(calls.length / 2),
      stops: number[] = [];
    let s = 0,
      t = start;
    for (let k = 0; k < dist.length; k += 1) {
      stops.push(calls[k * 2]);
      s += calls[k * 2 + 1] / 10;
      dist[k] = s;
      if (k) t += gaps[k - 1];
      times[k] = t;
    }
    return {
      id,
      path: p,
      route,
      sign,
      stops,
      dist,
      times,
      from: start - how.stand.early,
      to: t + how.stand.after,
      how,
    };
  });
  return { note: raw.note ?? "", routes: raw.routes, signs: raw.signs, stops: raw.stops, trips, path };
};
export const spot = (
  { at, far, kind }: Path,
  s: number,
  to: Spot = { x: 0, y: 0, dx: 0, dy: 0, kind: GROUND },
): Spot => {
  const k = seek(far, s),
    l = far[k] - far[k - 1] || 1,
    t = (s - far[k - 1]) / l,
    ax = at[k * 2 - 2],
    ay = at[k * 2 - 1],
    ux = at[k * 2] - ax,
    uy = at[k * 2 + 1] - ay;
  to.x = ax + ux * t;
  to.y = ay + uy * t;
  to.dx = ux / l;
  to.dy = uy / l;
  to.kind = kind[t < 0.5 ? k - 1 : k];
  return to;
};
export const rail = ({ z, far }: Path, s: number): number => (z ? read(z, far, s) : 0);
const pull = (tau: number, r: number): number =>
  tau < r
    ? (tau * tau) / (2 * r * (1 - r))
    : tau > 1 - r
      ? 1 - (1 - tau) ** 2 / (2 * r * (1 - r))
      : (tau - r / 2) / (1 - r);
export const stay = (trip: Trip, k: number): number => {
  const { stand, ride } = trip.how;
  if (k === trip.times.length - 1) return stand.after;
  const gap = trip.times[k + 1] - trip.times[k];
  return Math.max(
    Math.min(stand.least, gap * 0.25),
    Math.min(
      stand.most,
      gap * stand.share,
      gap - (trip.dist[k + 1] - trip.dist[k]) / stand.cruise - stand.cruise / ride.ramp,
    ),
  );
};
const between = (trip: Trip, path: Path, k: number, t: number): number => {
  const { ride } = trip.how,
    leave = trip.times[k] + stay(trip, k),
    T = trip.times[k + 1] - leave,
    D = trip.dist[k + 1] - trip.dist[k],
    a = read(path.ease, path.far, trip.dist[k]),
    b = read(path.ease, path.far, trip.dist[k + 1]),
    r = Math.max(0.06, Math.min(0.46, D / T / ride.ramp / T)),
    run = pull(Math.max(0, Math.min(1, (t - leave) / T)), r),
    even = D / T / (1 - r),
    eased = (b - a) / T / (1 - r),
    share = eased > ride.top ? Math.max(0, Math.min(1, (ride.top - even) / Math.max(1e-6, eased - even))) : 1;
  return share * read(path.far, path.ease, a + (b - a) * run) + (1 - share) * (trip.dist[k] + D * run);
};
export const at = (trip: Trip, path: Path, t: number): Moment => {
  const {
      times,
      dist,
      how: { door },
    } = trip,
    last = times.length - 1,
    k = t < times[0] ? 0 : t >= times[last] ? last : seek(times, t + 1e-9) - 1,
    leave = times[k] + stay(trip, k);
  if (t <= leave || k === last) {
    const held = stay(trip, k) >= door.need,
      from = k ? times[k] + door.open : -Infinity,
      to = k === last ? Infinity : leave - door.shut;
    return {
      s: dist[k],
      v: 0,
      stop: k,
      door: held ? Math.max(0, Math.min(1, (t - from) / door.slow, (to - t) / door.slow + 1)) : 0,
    };
  }
  const s = between(trip, path, k, t),
    h = 0.05;
  return {
    s,
    v: Math.max(0, (between(trip, path, k, t + h) - between(trip, path, k, t - h)) / (2 * h)),
    stop: -1,
    door: 0,
  };
};
export const when = (trip: Trip, path: Path, s: number): number => {
  const { dist, times } = trip,
    last = dist.length - 1;
  if (s <= dist[0]) return times[0];
  if (s >= dist[last]) return times[last];
  const k = seek(dist, s) - 1;
  let a = times[k] + stay(trip, k),
    b = times[k + 1];
  for (let n = 0; n < 24; n += 1) {
    const m = (a + b) / 2;
    if (between(trip, path, k, m) < s) a = m;
    else b = m;
  }
  return (a + b) / 2;
};
export const nearest = ({ at, far }: Path, x: number, y: number): { s: number; off: number } => {
  let s = 0,
    off = Infinity;
  for (let k = 1; k < far.length; k += 1) {
    const ax = at[k * 2 - 2],
      ay = at[k * 2 - 1],
      ux = at[k * 2] - ax,
      uy = at[k * 2 + 1] - ay,
      l = ux * ux + uy * uy || 1,
      t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / l)),
      d = Math.hypot(x - ax - ux * t, y - ay - uy * t);
    if (d < off) {
      s = far[k - 1] + (far[k] - far[k - 1]) * t;
      off = d;
    }
  }
  return { s, off };
};
export const running = (trips: Trip[], t: number, slack = 0): Trip[] =>
  trips.filter((r) => t >= r.from - slack && t <= r.to + slack);
