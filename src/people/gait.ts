import { wrap } from "./gaze.ts";
import { headingTo } from "./steer.ts";

/** How somebody on foot moves: `v` metres a second the way he faces, and what he remembers of his way. */
export interface Gait {
  v: number;
  vx: number;
  vy: number;
  /** How far he has turned one way without turning back, when he last did, and how much of the little way back he has used since. */
  spun: number;
  at: number;
  back: number;
  /** Since when he makes no headway, whether he stands and waits, since when, and for how long his way has been open again. */
  slow: number;
  waits: boolean;
  since: number;
  opens: number;
  /** The side on which he goes round something, 0 when nothing is in his way, for how long his way ahead has been free, and how often he has tried. */
  round: 0 | 1 | -1;
  clear: number;
  tries: number;
  /** When he last turned back for good. */
  turned: number;
  /** When he last came to a stand, for how long he has kept to his side, and where he is free to go, without the trembling. */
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

/** Radians a second: walking, and standing on one spot. */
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
  /** Whoever comes to a stand stands for so long, unless he is in a hurry. */ STANDS = 0.8,
  HURRIES = 2,
  AGILE = 1.4,
  /** Among many the free way trembles: he follows it with this delay, and with less when it gets narrow. */ CALMS = 0.2,
  NARROWS = 0.06,
  /** Whoever stands does not turn for less than this, and turns slowly. */ BOTHERS = 0.5,
  LOOKS = 1.1;
/** Turns his body towards `to`, at most `most` radians a second. After a real turn he does not turn back for a second and a half, whatever pulls at him. */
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
/** One step of somebody who wants to go `way` at `pace`, and among the others is free to go (gx, gy). He goes only where he faces and slows down to turn; when he gets no farther he stands and looks where he wants to go. Gives the way he faces then; `g.v` is how fast he goes. `nimble` is above 1 for whoever runs, and whoever is `led` by an order may turn back at once. */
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
/** Something is in his way that he did not see coming: he stops, and looks for a way round it like anybody who is held up. */
export const bumps = (g: Gait, t: number): void => {
  if (g.v) g.stopped = t;
  g.v = 0;
  if (!g.waits) {
    g.waits = true;
    g.opens = 0;
    if (t - g.since > ANEW) g.since = t;
  }
};
/** He stands: whatever he did before is over. */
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
/** What he does who has waited long enough: `side` is the side on which he could get round, 0 when there is none. Turning back he does once, and then for good. */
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
/** The way along the edge of what he goes round, always on the same side. It is over when the way ahead has been free for a moment. */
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
/** The nearer side on which one gets past what is ahead, or 0. */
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
/** How far ahead a rider looks for a free way. */
const looks = (v: number): number => Math.max(2, Math.min(7, v * 0.75));
const BROAD = 0.45;
/** The way a rider takes to get `want`: with half a horse's width to everything solid, or, where it stands closer than that already, just out of there. */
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
/** One step from (x, y) by (dx, dy). At a corner it slips along the edge, and slowly; `null` when it gets nowhere. */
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
/** How hard it can be reined in, in m/s². */
export const REINED = 6.5;
/** One step of a horse: it needs room to turn, the more the faster it goes, slows down for a sharp turn, and goes nowhere but forwards. */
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
