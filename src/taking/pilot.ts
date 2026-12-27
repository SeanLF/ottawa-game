import { drive, type Engine, locked } from "../player/drive.ts";
import type { Motion } from "../player/move.ts";
import { offBoxes } from "../core/room.ts";
import type { Spot } from "./lanes.ts";

/** Something as long and wide as a car: `dx`, `dy` is the way its nose points, `v` how fast it goes that way. */
export interface Hull extends Spot {
  z: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  wide: number;
  v: number;
}
export interface Size {
  front: number;
  rear: number;
  wide: number;
}
const LEVEL = { slope: 0, most: 0 },
  EVERY = 2,
  SIDES = [0, -3.3, 3.3, -6.4, 6.4],
  SOON = 1.5,
  SAFE = 6,
  ROOM = 0.35,
  FEET = 1.65,
  STOPS = 2.6,
  /** Slower than this it looks where it turns to, not where its nose points. */ SLOW = 4;
const within = (v: number, least: number, most: number): number => Math.max(least, Math.min(most, v));
export const paceOf = (m: Motion): number => m.vx * Math.cos(m.face) + m.vy * Math.sin(m.face);
/** The point of the line that is nearest to the car, looked for a little behind the last one and some way ahead. */
export const along = (line: readonly Spot[], k: number, p: Spot): number => {
  let best = Math.min(k, line.length - 1),
    least = Infinity;
  for (let n = Math.max(0, k - 2); n < Math.min(line.length, k + 24); n += 1) {
    const far = Math.hypot(line[n].x - p.x, line[n].y - p.y);
    if (far < least) {
      least = far;
      best = n;
    }
  }
  return best;
};
/** The place this far down the line from a point of it, and so far to the left of it. */
export const ahead = (line: readonly Spot[], k: number, far: number, off = 0): Spot => {
  const n = Math.min(line.length - 1, k + Math.max(1, Math.round(far / EVERY))),
    a = line[Math.max(0, n - 1)],
    b = line[n],
    l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: b.x - ((b.y - a.y) / l) * off, y: b.y + ((b.x - a.x) / l) * off };
};
/** How fast it may go here, so that it can still brake for every bend of the line and for its end. */
export const bends = (
  line: readonly Spot[],
  k: number,
  v: number,
  { grip, brake }: Pick<Engine, "grip" | "brake">,
  care: number,
  end: number,
): number => {
  const stop = brake * 0.7,
    n = Math.ceil(((v * v) / (2 * stop) + 14) / EVERY);
  let least = Infinity;
  for (let i = Math.max(2, k + 3); i < Math.min(line.length - 2, k + n); i += 1) {
    const a = line[i - 2],
      b = line[i],
      c = line[i + 2],
      ux = b.x - a.x,
      uy = b.y - a.y,
      wx = c.x - b.x,
      wy = c.y - b.y,
      bend =
        (2 * Math.abs(ux * wy - uy * wx)) /
        (Math.hypot(ux, uy) * Math.hypot(wx, wy) * Math.hypot(c.x - a.x, c.y - a.y) || 1);
    if (bend > 0.004) least = Math.min(least, Math.sqrt((grip * care) / bend + 2 * stop * (i - k) * EVERY));
  }
  const left = (line.length - 1 - k) * EVERY;
  return Math.min(least, Math.sqrt(end * end + 2 * stop * 0.6 * Math.max(0, left - 1)));
};
/** How far it has to turn the wheel to meet a place: pure pursuit, the arc from its hind axle through that place. */
const steers = (e: Engine, p: Spot, m: Motion, to: Spot): number => {
  const v = paceOf(m),
    dx = to.x - p.x,
    dy = to.y - p.y,
    far = Math.max(3, Math.hypot(dx, dy)),
    turn = Math.atan2(dy, dx) - m.face,
    side = Math.sin(turn),
    sharp = Math.cos(turn) < 0 ? Math.sign(side || 1) : side;
  return within((-Math.atan((2 * sharp * e.base) / far) / locked(e, v)) * Math.sign(v < -0.3 ? -1 : 1), -1, 1);
};
/** One step at this speed towards that place. Below zero it goes backwards. */
export const goes = (e: Engine, p: Spot, m: Motion, to: Spot, want: number, dt: number): void => {
  const v = paceOf(m),
    more = want - v,
    back = want < 0;
  drive(
    e,
    m,
    {
      ahead: 0,
      hurry: false,
      look: 0,
      side: steers(e, p, m, to),
      go: !back && more > 0.1 ? within(more / 1.5, 0.15, 1) : 0,
      brake: back
        ? more < 0
          ? within(-more / 2, 0.2, 1)
          : 0
        : more < -0.4 && v > 0.3
          ? within(-more / 4, 0.15, 1)
          : 0,
    },
    LEVEL,
    dt,
  );
};
const inside = (o: Hull, x: number, y: number, wide: number): boolean => {
  const ex = x - o.x,
    ey = y - o.y,
    a = ex * o.dx + ey * o.dy,
    l = ey * o.dx - ex * o.dy;
  return a > o.rear - ROOM - 0.6 && a < o.front + ROOM + 0.6 && Math.abs(l) < (o.wide + wide) / 2 + ROOM;
};
export interface Clear {
  off: number /** Metres until something stands or drives there, and how fast that goes. */;
  gap: number;
  lead: number;
}
/** Which way past what is in the street: beside the line on one side or the other, the one that is free the longest. */
export const dodges = (
  line: readonly Spot[],
  k: number,
  v: number,
  wide: number,
  now: number,
  things: readonly Hull[],
  solid: (x: number, y: number) => boolean,
): Clear => {
  const far = 12 + Math.max(0, v) * 1.5;
  let best: Clear = { off: 0, gap: 0, lead: 0 },
    most = -Infinity;
  for (const off of SIDES) {
    let gap = far,
      lead = v;
    for (let d = 2; d < far && gap === far; d += EVERY) {
      if (k + d / EVERY > line.length - 1) break;
      const p = ahead(line, k, d, off),
        t = Math.min(SOON, d / Math.max(v, 5));
      if (off && solid(p.x, p.y)) {
        gap = d;
        lead = 0;
        break;
      }
      for (const o of things)
        if (inside(o, p.x - o.dx * o.v * t, p.y - o.dy * o.v * t, wide)) {
          gap = d;
          lead = Math.max(
            0,
            o.v * ((ahead(line, k, d + 2).x - p.x) * o.dx + (ahead(line, k, d + 2).y - p.y) * o.dy > 0 ? 1 : 0),
          );
          break;
        }
    }
    const worth = gap - Math.abs(off) * 1.4 - Math.abs(off - now) * 1.2;
    if (worth > most) {
      most = worth;
      best = { off, gap: gap === far ? Infinity : gap, lead };
    }
  }
  return best;
};
/** The speed at which it still stops behind that. */
export const behind = ({ gap, lead }: Clear, front: number, brake: number): number =>
  gap === Infinity ? Infinity : Math.sqrt(lead * lead + 2 * brake * 0.6 * Math.max(0, gap - front - SAFE * 0.5));
/** People come first: how fast it may go with these in its way. `room` is how far beside it nobody may stand, `stop` how far before them it stands, `to` where it drives. */
export const spares = (
  p: Spot,
  m: Motion,
  { front, rear }: Size,
  to: Spot,
  people: Iterable<Spot>,
  brake: number,
  room = FEET,
  stop = STOPS,
): number => {
  const v = Math.max(0, paceOf(m)),
    way = v < SLOW ? Math.atan2(to.y - p.y, to.x - p.x) : m.face,
    c = Math.cos(way),
    s = Math.sin(way),
    sees = front + stop + (v * v) / (brake * 0.9) + v * 0.4;
  let least = Infinity;
  for (const q of people) {
    const dx = q.x - p.x,
      dy = q.y - p.y;
    if (Math.abs(dx) > sees + 4 || Math.abs(dy) > sees + 4) continue;
    const a = dx * c + dy * s,
      l = Math.abs(dy * c - dx * s);
    if (a > rear && a < sees && l < room + Math.min(1.2, a * 0.03))
      least = Math.min(least, Math.sqrt(2 * brake * 0.6 * Math.max(0, a - front - stop)));
  }
  return least;
};
/** How far somebody is from its body. */
const clearance = (p: Spot, face: number, { front, rear, wide }: Size, q: Spot): number => {
  const c = Math.cos(face),
    s = Math.sin(face),
    dx = q.x - p.x,
    dy = q.y - p.y,
    a = dx * c + dy * s,
    l = Math.abs(dy * c - dx * s);
  return Math.hypot(Math.max(0, a - front, rear - a), Math.max(0, l - wide / 2));
};
/** Whether this step brings it to somebody, nearer than `room`: then it stands, whatever it was doing. Past somebody who stands at its side it may go. */
export const touches = (
  from: Spot,
  to: Spot,
  face: number,
  size: Size,
  people: Iterable<Spot>,
  room = 0.5,
): boolean => {
  for (const q of people) {
    if (Math.abs(q.x - to.x) > 5 || Math.abs(q.y - to.y) > 5) continue;
    const now = clearance(to, face, size, q);
    if (now < room && now < clearance(from, face, size, q) - 1e-4) return true;
  }
  return false;
};
/** Its body as three circles from tail to nose. */
const rounds = ({ front, rear, wide }: Size): number[] => {
  const r = wide / 2;
  return [rear + r, (front + rear) / 2, front - r];
};
/** How deep two hulls are in each other, which way the first has to go to be free, and where on the second they touch, ahead of its middle. Null when they do not touch. */
export const meets = (
  p: Spot,
  face: number,
  size: Size,
  o: Hull,
  room = 0,
): { x: number; y: number; deep: number; at: number } | null => {
  if (Math.abs(o.x - p.x) > 12 || Math.abs(o.y - p.y) > 12) return null;
  const c = Math.cos(face),
    s = Math.sin(face);
  let best: { x: number; y: number; deep: number; at: number } | null = null;
  for (const d of rounds(size)) {
    const x = p.x + c * d,
      y = p.y + s * d,
      [nx, ny] = offBoxes([o], x, y, size.wide / 2 + room),
      deep = Math.hypot(nx - x, ny - y);
    if (deep > (best?.deep ?? 1e-6))
      best = { x: (nx - x) / deep, y: (ny - y) / deep, deep, at: (x - o.x) * o.dx + (y - o.y) * o.dy };
  }
  return best;
};
/** Whether it fits there between the walls. */
export const fits = (p: Spot, face: number, size: Size, solid: (x: number, y: number) => boolean): boolean =>
  rounds(size).every((d) => !solid(p.x + Math.cos(face) * d, p.y + Math.sin(face) * d));
