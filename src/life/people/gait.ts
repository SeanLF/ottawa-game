import { wrap } from "../../base/core/angle-wrap.ts";

import { headingTo } from "./steer.ts";

export interface Gait {
  v: number;
  vx: number;
  vy: number;
  spun: number;
  at: number;
  back: number;
  slow: number;
  waits: boolean;
  since: number;
  opens: number;
  round: 0 | 1 | -1;
  clear: number;
  tries: number;
  turned: number;
  stopped: number;
  kept: number;
  fx: number;
  fy: number;
}
export const gait = (): Gait => ({
  v: 0,
  vx: 0,
  vy: 0,
  spun: 0,
  at: -99,
  back: 0,
  slow: -1,
  waits: false,
  since: 0,
  opens: 0,
  round: 0,
  clear: 0,
  tries: 0,
  turned: -99,
  stopped: -99,
  kept: 0,
  fx: 0,
  fy: 0,
});

export const TURNS = 2.6;
const PIVOTS = 1.9;
const REAL = 0.6,
  SLACK = 0.25,
  SETTLES = 1.5,
  GAINS = 2.2,
  STOPS = 3.5,
  LEAST = 0.15,
  SHUT = 0.3,
  OPEN = 0.55,
  NOTICES = 0.35,
  QUICK = 1.8,
  SURE = 0.3,
  ANEW = 6,
  STANDS = 0.8,
  HURRIES = 2,
  AGILE = 1.4,
  CALMS = 0.2,
  NARROWS = 0.06,
  BOTHERS = 0.5,
  LOOKS = 1.1;
export const turns = (g: Gait, face: number, to: number, most: number, t: number, dt: number): number => {
  let by = Math.max(-most * dt, Math.min(most * dt, wrap(to - face)));
  if (by * g.spun < 0) {
    if (Math.abs(g.spun) > REAL && t - g.at < SETTLES) {
      const left = Math.max(0, SLACK - g.back);
      by = Math.max(-left, Math.min(left, by));
      g.back += Math.abs(by);
      return face + by;
    }
    g.spun = 0;
  }
  g.spun += by;
  g.back = 0;
  if (Math.abs(by) > 0.3 * dt) g.at = t;
  return face + by;
};
export const walks = (
  g: Gait,
  face: number,
  way: number,
  pace: number,
  gx: number,
  gy: number,
  t: number,
  dt: number,
  nimble = 1,
  led = false,
): number => {
  if (pace < LEAST) {
    g.waits = false;
    g.slow = t;
    g.opens = 0;
    gx = gy = 0;
  }
  const calm = !led && nimble < AGILE && pace < HURRIES,
    share = calm ? Math.min(1, dt / (Math.hypot(gx, gy) < Math.hypot(g.fx, g.fy) ? NARROWS : CALMS)) : 1;
  gx = g.fx += (gx - g.fx) * share;
  gy = g.fy += (gy - g.fy) * share;
  const free = Math.hypot(gx, gy),
    gets = gx * Math.cos(way) + gy * Math.sin(way);
  if (g.slow < 0) g.slow = t;
  g.opens = gets > OPEN * pace ? g.opens + dt : 0;
  if (g.waits) {
    if (g.opens > SURE && (!calm || t - g.since > STANDS)) {
      g.waits = false;
      g.slow = t;
    }
  } else if (pace < LEAST || gets > SHUT * pace) g.slow = t;
  else if (t - g.slow > NOTICES) {
    g.waits = true;
    g.since = t;
  }
  const stays = calm && !g.v && (g.waits || t - g.stopped < STANDS),
    wish = g.waits || free < LEAST ? way : Math.atan2(gy, gx),
    to = stays && Math.abs(wrap(wish - face)) < BOTHERS ? face : wish,
    most = stays ? LOOKS : (g.v > LEAST ? TURNS : PIVOTS) * Math.min(QUICK, nimble),
    turned = led ? face + Math.max(-most * dt, Math.min(most * dt, wrap(to - face))) : turns(g, face, to, most, t, dt),
    goal =
      g.waits || (calm && !g.v && (t - g.stopped < STANDS || g.opens < SURE))
        ? 0
        : free * Math.max(0, Math.cos(wrap(to - turned)));
  const had = g.v;
  g.v += Math.max(-STOPS * nimble * dt, Math.min(GAINS * nimble * dt, goal - g.v));
  if (goal < LEAST && g.v < LEAST) g.v = 0;
  if (had && !g.v) g.stopped = t;
  return turned;
};
export const bumps = (g: Gait, t: number): void => {
  if (g.v) g.stopped = t;
  g.v = 0;
  if (!g.waits) {
    g.waits = true;
    g.opens = 0;
    if (t - g.since > ANEW) g.since = t;
  }
};
export const halts = (g: Gait): void => {
  g.v = g.vx = g.vy = g.fx = g.fy = 0;
  g.slow = -1;
  g.waits = false;
  g.round = 0;
};

const PATIENCE = 2.2,
  FAITH = 1.5,
  TRIES = 2,
  FAITHFUL = 40;
export const gives = (g: Gait, t: number, own: number, side: () => 0 | 1 | -1): "round" | "back" | null => {
  if (!g.waits) {
    if (g.tries && !g.round && t - g.since > ANEW) g.tries = 0;
    return null;
  }
  if (t - g.since < PATIENCE + (own % 7) * 0.35) return null;
  const to = g.tries < TRIES ? side() : 0;
  g.waits = false;
  g.slow = g.since = t;
  g.opens = g.clear = 0;
  if (to) {
    g.round = to;
    g.kept = 0;
    g.tries += 1;
    return "round";
  }
  g.round = 0;
  g.tries = 0;
  if (t - g.turned < FAITHFUL) {
    g.waits = true;
    return null;
  }
  g.turned = t;
  return "back";
};
const PROBES = [0, 0.45, 0.9, 1.35, 1.8],
  PASSED = 0.7;
export const skirts = (g: Gait, way: number, dt: number, free: (way: number) => boolean): number => {
  if (!g.round) return way;
  g.kept += dt;
  for (const by of PROBES)
    if (free(way + g.round * by)) {
      g.clear = by ? 0 : g.clear + dt;
      if (g.clear > PASSED && g.kept > FAITH) g.round = 0;
      return way + g.round * by;
    }
  return way + g.round * PROBES[PROBES.length - 1];
};
const WIDE = [1, 1.8, 2.6, 3.6, 4.8, 6, 7.5, 9],
  DEEP = [0.8, 1.6, 2.6];
export const sideOf = (x: number, y: number, way: number, free: (x: number, y: number) => boolean): 0 | 1 | -1 => {
  const c = Math.cos(way),
    s = Math.sin(way),
    shut = [false, false];
  for (const wide of WIDE)
    for (const k of [0, 1]) {
      const by = k ? wide : -wide,
        ax = x - s * by,
        ay = y + c * by;
      if (shut[k]) continue;
      if (!free(ax, ay)) {
        shut[k] = true;
        continue;
      }
      if (DEEP.every((d) => free(ax + c * d, ay + s * d))) return k ? 1 : -1;
    }
  return 0;
};
const REINS = 1.5,
  PULLS = 7,
  GATHERS = 4.5;
const looks = (v: number): number => Math.max(2, Math.min(7, v * 0.75));
const BROAD = 0.45;
export const picks = (
  x: number,
  y: number,
  want: number,
  face: number,
  v: number,
  free: (x: number, y: number) => boolean,
): number =>
  headingTo(
    x,
    y,
    want,
    face,
    (a, b) => free(a, b) && free(a + BROAD, b) && free(a - BROAD, b) && free(a, b + BROAD) && free(a, b - BROAD),
    looks(v),
  ) ??
  headingTo(x, y, want, face, free, 1) ??
  want;
export const slips = (
  x: number,
  y: number,
  dx: number,
  dy: number,
  free: (x: number, y: number) => boolean,
): [x: number, y: number, whole: boolean] | null =>
  free(x + dx, y + dy)
    ? [x + dx, y + dy, true]
    : Math.abs(dx) >= Math.abs(dy)
      ? free(x + dx, y)
        ? [x + dx, y, false]
        : null
      : free(x, y + dy)
        ? [x, y + dy, false]
        : null;
export const REINED = 6.5;
export const canters = (g: Gait, face: number, way: number, pace: number, dt: number): number => {
  const most = Math.min(REINS + 0.7, PULLS / Math.max(1, g.v)),
    off = wrap(way - face),
    by = Math.max(-most * dt, Math.min(most * dt, off)),
    left = Math.abs(off - by),
    goal = pace * (left > 1.4 ? 0.12 : left > 0.5 ? 0.45 : 1);
  g.v += Math.max(-REINED * dt, Math.min(GATHERS * dt, goal - g.v));
  if (goal < LEAST && g.v < LEAST) g.v = 0;
  return face + by;
};
