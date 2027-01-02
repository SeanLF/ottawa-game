import { z } from "zod";
import { type Road, TAPER } from "../../place/ground/roads/junctions.ts";
import { beside, trimmed } from "../../place/ground/roads/road-network.ts";
import raw from "./lane-paths.json" with { type: "json" };

const distance = z.number().positive();
const {
  bikeBerth,
  truckHalfWidth,
  minimumStep,
  joinGap,
  bendCross,
  bendReach,
  bendStep,
  bendAngle,
  shortenTolerance,
  onwardReach,
  onwardDot,
} = z
  .strictObject({
    bikeBerth: distance,
    truckHalfWidth: distance,
    minimumStep: distance,
    joinGap: distance,
    bendCross: z.number().min(0).max(1),
    bendReach: distance,
    bendStep: distance,
    bendAngle: z.number().min(0).max(Math.PI),
    shortenTolerance: distance,
    onwardReach: distance,
    onwardDot: z.number().min(-1).max(1),
  })
  .parse(raw);

type Lane = Pick<Road, "lanes" | "wide"> & { bike: number };
interface Pace {
  pace?: number;
  turn?: number;
}

export interface Path {
  at: number[];
  up: number[];
  far: number[];
  pace: number[];
}
interface Spot {
  k: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  up: boolean;
  pace: number;
}

export const blank = (): Spot => ({ k: 1, x: 0, y: 0, dx: 0, dy: 0, up: false, pace: 0 });
export const lane = (w: Lane, forth: boolean, n: number, bike: boolean) => {
  const [f, b] = w.lanes,
    total = (f + b) * w.wide,
    [mine, other] = forth ? [f, b] : [b, f];
  return bike
    ? w.bike === 2
      ? w.wide / 2
      : total / 2 - bikeBerth
    : (Math.min(n, mine - 1) + 0.5 + other) * w.wide -
        total / 2 -
        (w.bike === 1 && n >= mine - 1 ? Math.max(0, Math.min(bikeBerth, w.wide / 2 - truckHalfWidth)) : 0);
};
const push = (p: Path, x: number, y: number, up: number, pace: number) => {
  const n = p.far.length;
  if (n) {
    const d = Math.hypot(x - p.at[n * 2 - 2], y - p.at[n * 2 - 1]);
    if (d < minimumStep) return;
    p.far.push(p.far[n - 1] + d);
  } else p.far.push(0);
  p.at.push(x, y);
  p.up.push(up);
  p.pace.push(pace);
};
export const track = (
  w: Lane & Pick<Road, "at" | "ends">,
  forth: boolean,
  n: number,
  bike: boolean,
  trim: number[],
) => {
  const line: number[] = [];
  if (forth) line.push(...w.at);
  else for (let k = w.at.length - 2; k >= 0; k -= 2) line.push(w.at[k], w.at[k + 1]);
  const ends = forth ? w.ends : [w.ends[1], w.ends[0]];
  return trimmed(beside(line, lane(w, forth, n, bike)), trim[ends[0]], trim[ends[1]]);
};
const bridge = (p: Path, line: number[], up: number, pace: number, bendy: number): number => {
  const n = p.far.length,
    ax = p.at[n * 2 - 2],
    ay = p.at[n * 2 - 1],
    bx = line[0],
    by = line[1],
    ux = ax - p.at[n * 2 - 4],
    uy = ay - p.at[n * 2 - 3],
    vx = line[2] - bx,
    vy = line[3] - by,
    lu = Math.hypot(ux, uy) || 1,
    lv = Math.hypot(vx, vy) || 1,
    bend = (ux * vy - uy * vx) / lu / lv,
    gap = Math.hypot(bx - ax, by - ay);
  if (gap <= joinGap) return 2;
  const t = Math.abs(bend) > bendCross ? ((bx - ax) * vy - (by - ay) * vx) / (ux * vy - uy * vx) : -1,
    intersects = t > 0 && t * lu < gap * bendReach,
    cx = intersects ? ax + ux * t : (ax + bx) / 2,
    cy = intersects ? ay + uy * t : (ay + by) / 2,
    steps = Math.max(2, Math.ceil(gap / bendStep)),
    turn = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy) / lu / lv))),
    slow = turn > bendAngle ? bendy : pace;
  for (let k = 1; k < steps; k += 1) {
    const f = k / steps,
      g = 1 - f;
    push(p, g * g * ax + 2 * g * f * cx + f * f * bx, g * g * ay + 2 * g * f * cy + f * f * by, up, slow);
  }
  return 0;
};
export const join = (
  p: Path,
  line: number[],
  w: { pace: number; up: boolean },
  { pace: top = Infinity, turn: bendy = top }: Pace,
) => {
  const pace = Math.min(w.pace, top),
    up = w.up ? 1 : 0,
    first = p.far.length > 1 ? bridge(p, line, up, pace, bendy) : 0;
  for (let k = first; k < line.length; k += 2) push(p, line[k], line[k + 1], up, pace);
};
export const long = (line: number[]) => {
  let l = 0;
  for (let k = 2; k < line.length; k += 2) l += Math.hypot(line[k] - line[k - 2], line[k + 1] - line[k - 1]);
  return l;
};
export const shorten = (p: Path, least: number) => {
  const goal = Math.max(least, p.far[p.far.length - 1] - TAPER);
  if (goal >= p.far[p.far.length - 1] - shortenTolerance) return;
  const at = spot(p, goal);
  p.at.length = at.k * 2;
  p.up.length = p.pace.length = p.far.length = at.k;
  push(p, at.x, at.y, at.up ? 1 : 0, at.pace);
};
export const spot = (p: Path, s: number, from = 1, at = blank()): Spot => {
  let k = from;
  while (k < p.far.length - 1 && p.far[k] < s) k += 1;
  const l = p.far[k] - p.far[k - 1] || 1,
    t = (s - p.far[k - 1]) / l;
  at.k = k;
  at.dx = (p.at[k * 2] - p.at[k * 2 - 2]) / l;
  at.dy = (p.at[k * 2 + 1] - p.at[k * 2 - 1]) / l;
  at.x = p.at[k * 2 - 2] + at.dx * l * t;
  at.y = p.at[k * 2 - 1] + at.dy * l * t;
  at.up = p.up[k] === 1;
  at.pace = p.pace[k];
  return at;
};
export const onward = (p: Path, from: number, to: number): boolean => {
  const a = spot(p, from),
    b = spot(p, to + onwardReach);
  return a.dx * b.dx + a.dy * b.dy > onwardDot;
};
