import { hash } from "../design/compose.ts";

/** The airport as `airport.py` cuts it out of the open map: runway directions, stands, and the ways between them as flat lists of x and y. */
export interface Airport {
  runways: [ax: number, ay: number, dx: number, dy: number, leave: number][];
  seats: Stand[];
  parked: Stand[];
  ways: [into: number[], away: number[]][][];
}
export type Stand = [x: number, y: number, turn: number];
/** `up` is metres above the runway, null while the wheels are on the ground. */
export interface Pose {
  id: number;
  kind: number;
  coat: number;
  x: number;
  y: number;
  up: number | null;
  way: number;
  pitch: number;
  bank: number;
  speed: number;
}
/** Seconds from one visit to the next, the share of propeller planes, and the seconds between two that only fly over: a small one low, and a large one high up. */
export interface Beat {
  every: number;
  share: number;
  tour: number;
  high: number;
}
export const TODAY: Beat = { every: 480, share: 0.35, tour: 1500, high: 1200 },
  SOLARPUNK: Beat = { every: 1500, share: 1, tour: 2400, high: Infinity };

const FAST = 125,
  FINAL = 70,
  TAXI = 9,
  OUTER = 25000,
  INNER = 9000,
  TOUCH = 320,
  SLOPE = Math.tan(Math.PI / 60),
  OUT = 1800,
  PUSH = 1.5,
  PULL = 2,
  LIFT = 75,
  SWEEP = 6000,
  ROUND = 4000,
  GONE = 480,
  SHIFT = 14400,
  TOUR = 700,
  CROSS = 460;
const lengthOf = (w: readonly number[]): number => {
  let s = 0;
  for (let k = 2; k < w.length; k += 2) s += Math.hypot(w[k] - w[k - 2], w[k + 1] - w[k - 1]);
  return s;
};
const spot = (w: readonly number[], s: number): [number, number] => {
  let left = Math.max(0, s);
  for (let k = 2; k < w.length; k += 2) {
    const n = Math.hypot(w[k] - w[k - 2], w[k + 1] - w[k - 1]);
    if (left <= n && n)
      return [w[k - 2] + ((w[k] - w[k - 2]) * left) / n, w[k - 1] + ((w[k + 1] - w[k - 1]) * left) / n];
    left -= n;
  }
  return [w[w.length - 2], w[w.length - 1]];
};
/** A place on a way and its direction, with the corners rounded: the nose wheel is ahead of the main wheels. */
const along = (w: readonly number[], s: number): { x: number; y: number; way: number } => {
  const h = Math.max(0.5, Math.min(12, s, lengthOf(w) - s)),
    [ax, ay] = spot(w, s - h),
    [bx, by] = spot(w, s + h);
  return { x: (ax + bx) / 2, y: (ay + by) / 2, way: Math.atan2(by - ay, bx - ax) };
};
export const between = (a: number, b: number, k: number): number =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, Math.max(0, k));
const gone = (v0: number, v1: number, long: number, t: number): number => {
  const all = (2 * long) / (v0 + v1);
  return v0 * t + (((v1 - v0) / all) * t * t) / 2;
};

/** One plane from the far approach to its stand and out again, by the seconds since it came into sight. */
export const visit = (
  port: Airport,
  dir: number,
  seat: number,
  sweep: number,
  t: number,
): Omit<Pose, "id" | "kind" | "coat"> | null => {
  const [ax, ay, dx, dy, leave] = port.runways[dir],
    long = Math.hypot(dx, dy),
    ux = dx / long,
    uy = dy / long,
    way = Math.atan2(uy, ux),
    [into, away] = port.ways[dir][seat],
    [, , turn] = port.seats[seat],
    on = (s: number) => ({ x: ax + ux * s, y: ay + uy * s, way });
  const outer = (2 * OUTER) / (FAST + FINAL),
    inner = INNER / FINAL,
    roll = leave - TOUCH,
    brake = (2 * roll) / (FINAL + TAXI),
    taxi = lengthOf(into) / TAXI;
  if (t < 0) return null;
  if (t < outer + inner) {
    const left = t < outer ? OUTER + INNER - gone(FAST, FINAL, OUTER, t) : INNER - (t - outer) * FINAL,
      flare = Math.max(0, 1 - left / 400);
    return {
      ...on(TOUCH - left),
      up: Math.max(0.01, left * SLOPE),
      pitch: 0.035 + flare * 0.06,
      bank: 0,
      speed: t < outer ? FAST + ((FINAL - FAST) * t) / outer : FINAL,
    };
  }
  let s = t - outer - inner;
  if (s < brake)
    return {
      ...on(TOUCH + gone(FINAL, TAXI, roll, s)),
      up: null,
      pitch: 0.095 * Math.max(0, 1 - s / 5),
      bank: 0,
      speed: FINAL + ((TAXI - FINAL) * s) / brake,
    };
  s -= brake;
  if (t < OUT) {
    const p = along(into, s * TAXI),
      left = lengthOf(into) - s * TAXI;
    return {
      ...p,
      way: s < 4 ? between(way, p.way, s / 4) : between(p.way, turn, 1 - left / 30),
      up: null,
      pitch: 0,
      bank: 0,
      speed: s < taxi ? TAXI : 0,
    };
  }
  s = t - OUT;
  const back = Math.hypot(away[2] - away[0], away[3] - away[1]),
    push = back / PUSH,
    whole = lengthOf(away),
    drive = push + 10 + (whole - back) / TAXI;
  if (s < push) {
    const [x, y] = spot(away, s * PUSH);
    return { x, y, way: turn, up: null, pitch: 0, bank: 0, speed: PUSH };
  }
  if (s < drive) {
    const p = along(away, back + Math.max(0, s - push - 10) * TAXI),
      [cx, cy] = spot(away, back),
      k = Math.min(1, (s - push) / 10);
    return {
      x: cx + (p.x - cx) * k,
      y: cy + (p.y - cy) * k,
      way: between(turn, p.way, (s - push) / 10),
      up: null,
      pitch: 0,
      bank: 0,
      speed: s < push + 10 ? 0 : TAXI,
    };
  }
  s -= drive;
  const [ex, ey] = [away[away.length - 2], away[away.length - 1]],
    from = (ex - ax) * ux + (ey - ay) * uy,
    last = along(away, whole).way;
  if (s < 8) return { ...on(from), way: between(last, way, s / 8), up: null, pitch: 0, bank: 0, speed: 0 };
  s -= 8;
  const run = LIFT / PULL,
    air = s - run;
  if (air < 0)
    return {
      ...on(from + (PULL * s * s) / 2),
      up: null,
      pitch: 0.12 * Math.max(0, 1 + air / 3),
      bank: 0,
      speed: PULL * s,
    };
  if (air > GONE) return null;
  const quick = Math.min(air, 60),
    speed = LIFT + quick * 0.8,
    far = LIFT * air + 0.4 * quick * quick + 48 * (air - quick),
    up = 0.01 + 9 * (air < 8 ? (air * air) / 16 : air - 4),
    sure = Math.min(1, air / 8),
    pitch = 0.12 + 0.04 * sure,
    start = from + (LIFT * run) / 2,
    bend = Math.min(Math.abs(sweep), Math.max(0, far - SWEEP) / ROUND),
    side = Math.sign(sweep) || 1;
  const p = on(start + Math.min(far, SWEEP)),
    rest = Math.max(0, far - SWEEP - Math.abs(sweep) * ROUND),
    heading = way + side * bend,
    cx = p.x - side * uy * ROUND,
    cy = p.y + side * ux * ROUND,
    turning = far > SWEEP && bend < Math.abs(sweep);
  const x = far < SWEEP ? p.x : cx + side * Math.sin(heading) * ROUND + Math.cos(heading) * rest,
    y = far < SWEEP ? p.y : cy - side * Math.cos(heading) * ROUND + Math.sin(heading) * rest;
  return {
    x,
    y,
    way: heading,
    up,
    pitch,
    bank: turning ? side * 0.35 * Math.min(1, bend * 5, (Math.abs(sweep) - bend) * 5) : 0,
    speed,
  };
};
/** A plane that crosses the town in a straight line and is gone after `all` seconds. */
const over = (
  k: number,
  t: number,
  all: number,
  speed: number,
  aside: number,
  up: number,
): Omit<Pose, "id" | "kind" | "coat"> => {
  const way = hash(k, 5) * Math.PI * 2,
    off = (hash(k, 6) - 0.5) * aside,
    s = (t - all / 2) * speed;
  return {
    x: Math.cos(way) * s - Math.sin(way) * off,
    y: Math.sin(way) * s + Math.cos(way) * off,
    up: up * (1 + hash(k, 7) * 0.2),
    way,
    pitch: 0.02,
    bank: 0,
    speed,
  };
};
/** The planes in the air and on the way when nothing is heard: the same for everybody at the same second. */
export const pattern = (port: Airport, now: number, { every, share, tour, high }: Beat): Pose[] => {
  const out: Pose[] = [],
    newest = Math.floor(now / every),
    life = OUT + 900 + GONE;
  for (let k = newest; k > newest - Math.ceil(life / every); k -= 1) {
    const start = k * every,
      wind = hash(Math.floor(start / SHIFT), 1) < 0.5 ? 0 : 1,
      dir = wind + (hash(k % 1e5, 2) < 0.8 ? 0 : 2),
      p = visit(port, dir, k % port.seats.length, (hash(k % 1e5, 3) - 0.5) * 3, now - start);
    if (p) out.push({ id: k, kind: hash(k % 1e5, 4) < share ? 1 : 0, coat: hash(k % 1e5, 8), ...p });
  }
  const k = Math.floor(now / tour),
    low = now - k * tour,
    n = Math.floor(now / high),
    above = now - n * high;
  if (low < TOUR) out.push({ id: -k, kind: 2, coat: hash(k % 1e5, 9), ...over(k % 1e5, low, TOUR, 58, 5000, 450) });
  if (above < CROSS)
    out.push({ id: -1e9 - n, kind: 0, coat: hash(n % 1e5, 10), ...over(n % 1e5, above, CROSS, 225, 16000, 9800) });
  return out;
};
