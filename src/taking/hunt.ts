import type { Part } from "../games/zombies/gun.ts";
import { health, odds, where } from "./health.ts";
import { drones as rules } from "./law.ts";

export interface At {
  x: number;
  y: number;
  z: number;
}
export interface Flyer extends At {
  id: number;
  vx: number;
  vy: number;
  vz: number;
  face: number /** Its own place on the ring round him, as an angle. */;
  ring: number;
  sees: boolean /** Seconds until it looks again. */;
  looks: number /** When it shoots next. */;
  fires: number /** It is called back. */;
  home: boolean /** Since when it falls, and since when it lies there broken. */;
  fell: number | null;
  lies: number | null;
}
export interface Him extends At {
  vx: number;
  vy: number /** None in a city without drones, near the War Memorial, or when he is caught. */;
  leaves: number /** So high over the ground. */;
  lift: number /** Indoors or under a roof. */;
  covered: boolean /** The share of the distance from which he is noticed, less than 1 when he crouches. */;
  seen?: number /** The share of the shots that would meet him, less than 1 when he is low. */;
  hit?: number /** Whether a wall, a car or a thing of the street stops a shot from there at that part of him. */;
  hides?: (from: At, part: Part) => boolean;
}
/** `up`: since when he is high enough for them. `seen` and `last`: when and where one of them saw him last. */
export interface Hunt {
  up: number | null;
  called: boolean;
  seen: number;
  last: At;
  next: number;
  made: number;
  all: readonly Flyer[];
}
export const NONE: Hunt = { up: null, called: false, seen: 0, last: { x: 0, y: 0, z: 0 }, next: 0, made: 0, all: [] };
/** How high the highest thing at a place is: the ground, or the roof on it. */
export type Top = (x: number, y: number) => number;
const LOOKS = 0.25,
  PACE = 3,
  HEAD = 1.2,
  TURNS = 0.16,
  ROUND = Math.PI * 2,
  /** So much higher than he it flies, and how high over a roof. */ RISES = 3.6,
  CLEAR = 2,
  OVER = 10.5,
  WIDE = 20,
  PULLS = 1.8,
  FALLS = 9.81,
  BESIDE = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4];
export const paceAt = (leaves: number): number => rules.pace + rules.more * leaves;
const off = (a: At, b: At): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** No roof stands between the two. */
export const clear = (a: At, b: At, top: Top): boolean => {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / PACE);
  for (let k = 1; k < n; k += 1)
    if (top(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n) > a.z + ((b.z - a.z) * k) / n) return false;
  return true;
};
/** Its place on the ring, the next free one beside it, or right over him where houses stand all round. */
const slot = (d: Flyer, him: Him, top: Top): At => {
  const wide = (rules.near + rules.far) / 2 - 0.5;
  for (const by of BESIDE) {
    const at = { x: him.x + Math.cos(d.ring + by) * wide, y: him.y + Math.sin(d.ring + by) * wide, z: him.z + RISES };
    if (top(at.x, at.y) + CLEAR < at.z + 0.5 && clear(at, him, top)) return at;
  }
  return { x: him.x, y: him.y, z: him.z + OVER };
};
/** Without him in view it circles over the place where he was. */
const goal = (d: Flyer, him: Him, last: At, top: Top): At => {
  if (d.home) return { x: d.x + (d.x - last.x || 1) * 9, y: d.y + (d.y - last.y) * 9, z: d.z + 40 };
  if (d.sees) return slot(d, him, top);
  if (Math.hypot(d.x - last.x, d.y - last.y) > WIDE * 1.6) return { x: last.x, y: last.y, z: last.z + OVER };
  const x = last.x + Math.cos(d.ring) * WIDE,
    y = last.y + Math.sin(d.ring) * WIDE;
  return { x, y, z: Math.max(last.z + OVER, top(x, y) + OVER) };
};
const flown = (d: Flyer, him: Him, last: At, top: Top, dt: number): Flyer => {
  const most = paceAt(Math.max(1, him.leaves)),
    to = goal(d, him, last, top),
    fast = Math.hypot(him.vx, him.vy),
    far = Math.hypot(d.x - him.x, d.y - him.y) || 1,
    /** Whoever darts at it can reach it with a bat. */ meets =
      far < rules.near - 1 && (him.vx * (d.x - him.x) + him.vy * (d.y - him.y)) / far > fast * 0.7,
    with2 = d.sees && !d.home && !meets ? 1 : 0;
  let wx = (to.x - d.x) * PULLS + him.vx * with2,
    wy = (to.y - d.y) * PULLS + him.vy * with2,
    wz = (to.z - d.z) * PULLS;
  const long = Math.hypot(wx, wy, wz),
    less = long > most ? most / long : 1;
  wx *= less;
  wy *= less;
  wz *= less;
  const need = Math.max(...[0, 0.3, 0.7, 1.2].map((s) => top(d.x + d.vx * s, d.y + d.vy * s))) + CLEAR;
  if (d.z < need) {
    wz = Math.max(wz, Math.min(most, (need - d.z) * 4));
    if (d.z < need - CLEAR) {
      wx *= 0.3;
      wy *= 0.3;
    }
  }
  const ax = wx - d.vx,
    ay = wy - d.vy,
    az = wz - d.vz,
    push = Math.hypot(ax, ay, az),
    take = push > rules.turns * dt ? (rules.turns * dt) / push : 1;
  let vx = d.vx + ax * take,
    vy = d.vy + ay * take,
    vz = d.vz + az * take,
    x = d.x + vx * dt,
    y = d.y + vy * dt;
  if (top(x, y) > d.z) {
    x = d.x;
    y = d.y;
    vx = vy = 0;
    vz = Math.max(vz, 6);
  }
  const z = Math.max(d.z + vz * dt, top(x, y) + 0.5),
    looks = d.sees && !d.home ? Math.atan2(him.y - y, him.x - x) : Math.hypot(vx, vy) > 1 ? Math.atan2(vy, vx) : d.face;
  return {
    ...d,
    x,
    y,
    z,
    vx,
    vy,
    vz,
    ring: (d.ring + TURNS * dt) % ROUND,
    face: d.face + Math.atan2(Math.sin(looks - d.face), Math.cos(looks - d.face)) * (1 - Math.exp(-6 * dt)),
  };
};
const fallen = (d: Flyer, top: Top, t: number, dt: number): Flyer => {
  if (d.lies !== null) return d;
  const vz = d.vz - FALLS * dt,
    stops = top(d.x + d.vx * dt, d.y + d.vy * dt) > d.z + 0.3,
    x = stops ? d.x : d.x + d.vx * dt,
    y = stops ? d.y : d.y + d.vy * dt,
    z = d.z + vz * dt,
    low = top(x, y);
  return z > low
    ? { ...d, x, y, z, vz, ...(stops && { vx: 0, vy: 0 }) }
    : { ...d, x, y, z: low, vx: 0, vy: 0, vz: 0, lies: t };
};
/** One goes down, thrown the way the blow went, and nobody sends another at once. Whatever it falls on is not hurt. */
export const downed = (h: Hunt, id: number, way: { x: number; y: number }, push: number, t: number): Hunt => ({
  ...h,
  next: Math.max(h.next, t + rules.again),
  all: h.all.map((d) =>
    d.id === id && d.fell === null
      ? {
          ...d,
          fell: t,
          sees: false,
          vx: d.vx * 0.4 + way.x * push * 3,
          vy: d.vy * 0.4 + way.y * push * 3,
          vz: Math.min(1.5, d.vz),
        }
      : d,
  ),
});
/** The police in the air, one step on: who comes, who sees him, who shoots and who is gone. */
export const hunted = (
  h: Hunt,
  him: Him,
  top: Top,
  t: number,
  dt: number,
  luck: () => number,
): { hunt: Hunt; seen: boolean; fired: Flyer[]; hits: Part[]; broke: Flyer[] } => {
  const { leaves } = him,
    fast = Math.hypot(him.vx, him.vy),
    most = paceAt(Math.max(1, leaves)),
    up = leaves && him.lift > rules.over ? (h.up ?? t) : null,
    calls = leaves > 0 && (h.called || (up !== null && t - up >= rules.after));
  let { last, next, made } = h,
    seen = calls && !h.called ? t : h.seen;
  if (calls && !h.called) last = { x: him.x, y: him.y, z: him.z };
  const called = calls && (up !== null || t - seen < rules.gives),
    wanted = called ? rules.comes[Math.min(leaves, rules.comes.length) - 1] : 0,
    fired: Flyer[] = [],
    hits: Part[] = [],
    broke: Flyer[] = [];
  let left = wanted;
  const all = h.all
    .map((d): Flyer => {
      if (d.fell !== null) {
        const now = fallen(d, top, t, dt);
        if (d.lies === null && now.lies !== null) broke.push(now);
        return now;
      }
      const home = d.home || left <= 0;
      if (!home) left -= 1;
      const looks = d.looks - dt,
        far = off(d, him),
        sees =
          home || him.covered || far > rules.eyes * (him.seen ?? 1)
            ? false
            : looks < 0
              ? clear(d, { x: him.x, y: him.y, z: him.z + HEAD }, top)
              : d.sees,
        now = flown({ ...d, home, sees, looks: looks < 0 ? LOOKS : looks }, him, last, top, dt);
      if (!sees || leaves < rules.armed || far > rules.range) return { ...now, fires: Infinity };
      if (now.fires === Infinity) return { ...now, fires: t + health.aim.settles * (0.7 + luck() * 0.6) };
      if (t < now.fires) return now;
      fired.push(now);
      if (luck() < odds(far, fast) * rules.sways * (him.hit ?? 1)) {
        const part = where(luck());
        if (!him.hides?.(now, part)) hits.push(part);
      }
      return { ...now, fires: t + health.aim.each * (0.6 + luck() * 0.8) };
    })
    .filter((d) =>
      d.lies !== null
        ? t - d.lies < rules.lies
        : d.fell !== null || (d.home ? off(d, him) < rules.from : d.sees || off(d, him) < rules.loses),
    );
  const there = all.filter((d) => d.fell === null && !d.home),
    sight = there.some((d) => d.sees);
  if (sight) {
    seen = t;
    last = { x: him.x, y: him.y, z: him.z };
  }
  if (there.length < wanted && fast < most && t >= next) {
    const from = up === null ? last : him,
      ring = there.length ? there[0].ring + (there.length * ROUND) / 3 : luck() * ROUND,
      x = from.x + Math.cos(ring) * rules.from,
      y = from.y + Math.sin(ring) * rules.from;
    all.push({
      id: made,
      x,
      y,
      z: Math.max(top(x, y) + OVER * 1.5, from.z + RISES),
      vx: 0,
      vy: 0,
      vz: 0,
      face: ring + Math.PI,
      ring,
      sees: false,
      looks: 0,
      fires: Infinity,
      home: false,
      fell: null,
      lies: null,
    });
    made += 1;
    next = t + rules.next;
  }
  return { hunt: { up, called, seen, last, next, made, all }, seen: sight, fired, hits, broke };
};
