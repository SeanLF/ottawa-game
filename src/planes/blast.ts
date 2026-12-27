import { z } from "zod";
import raw from "./blast.json" with { type: "json" };

const much = z.number().positive();
/** From which speed a wreck blows up, in m/s, and how long each thing after it lasts, in seconds. */
export const row = z
  .strictObject({
    from: much,
    watches: much,
    fire: much,
    smokes: much,
    /** So long a car burns when nobody puts it out. */ burns: much,
    fades: much,
    lies: much,
    rests: much,
    pieces: much.int(),
    soot: z.strictObject({ wide: much, high: much, fades: much, reach: much }),
    quake: z.strictObject({ lasts: much, near: much, much, tilts: much }),
    rides: z.strictObject({ kilo: much, size: much }),
    sound: much,
  })
  .parse(raw);
export type Into = "wall" | "ground" | "water";
/** Where a plane blew up: east, north, height over the sea, the ground under it, when, how it flew, and how large it was: a fighter is 1. */
export interface Blast {
  x: number;
  y: number;
  z: number;
  floor: number;
  t: number;
  face: number;
  v: number;
  into: Into;
  size: number;
  kind: number;
  coat: number /** The stand that is empty because of it. */;
  stand?: number;
}
/** A plane that is done for blows up when it was fast; a slow one only stands there broken. */
export const bursts = (v: number, breaks: boolean): boolean => breaks && Math.abs(v) >= row.from;
/** A car or a motorcycle has no tanks full of kerosene: it only burns, and only when one blow took this many joules from each kilogram of it, which is 125 km/h into a wall. */
export const ignites = (into: number): boolean => (into * into) / 2 >= row.rides.kilo;
/** What burns without a bang: which ride, where, since when, and how large against a car. */
export interface Flames {
  of: object;
  x: number;
  y: number;
  z: number;
  t: number;
  size: number /** How much of it the firefighters have left, 1 to 0. */;
  left?: number;
}
/** Its flames and its smoke are gone. */
export const burnt = (since: number): boolean => since < 0 || since > row.burns + 8;
export const sizeOf = (long: number): number => 0.5 + long / 17;
const G = 9.81,
  BOUNCE = 0.28,
  TAU = Math.PI * 2;
const dice = (k: number, n: number): number => {
  const s = Math.sin(k * 91.345 + n * 47.853) * 47453.5453;
  return s - Math.floor(s);
};
export interface Piece {
  x: number;
  y: number;
  z: number /** How far it has turned about its own axis. */;
  turn: number;
  lies: boolean;
}
/** How a piece leaves, in m/s: off a wall back to where it came from, on the ground on and up, on water hardly at all. */
export const leaves = (k: number, { face, v, into, size }: Blast): [vx: number, vy: number, up: number] => {
  const on = { wall: -0.12, ground: 0.3, water: 0.12 }[into] * Math.min(v, 160),
    wide = (into === "wall" ? 0.42 : 1) * Math.PI,
    way = face + (into === "wall" ? Math.PI : 0) + (dice(k, 1) - 0.5) * wide * 2 * (into === "wall" ? 1 : 0.9),
    out = (5 + 17 * dice(k, 2)) * (0.7 + 0.3 * size);
  return [
    Math.cos(face) * on * dice(k, 3) + Math.cos(way) * out,
    Math.sin(face) * on * dice(k, 3) + Math.sin(way) * out,
    (into === "wall" ? 3 : 8) + 15 * dice(k, 4),
  ];
};
/** Where a piece is so many seconds after it: thrown, one bounce, a short slide, and then it lies there. */
export const piece = (k: number, b: Blast, since: number, floor = b.floor): Piece => {
  const [vx, vy, up] = leaves(k, b),
    high = Math.max(0, b.z - floor),
    first = (up + Math.sqrt(up * up + 2 * G * high)) / G,
    hits = Math.max(0, G * first - up),
    again = (2 * hits * BOUNCE) / G,
    t = Math.min(since, first),
    u = Math.min(Math.max(0, since - first), again),
    gone = t + u * 0.4,
    spins = (3 + 9 * dice(k, 5)) * (dice(k, 6) < 0.5 ? -1 : 1);
  return {
    x: b.x + vx * gone,
    y: b.y + vy * gone,
    z: since < first ? b.z + up * t - (G * t * t) / 2 : floor + hits * BOUNCE * u - (G * u * u) / 2,
    turn: dice(k, 7) * TAU + spins * gone,
    lies: since >= first + again,
  };
};
/** How hard the picture shakes, from 0 to 1, so far away and so long after it: the shock takes its time like the sound. */
export const quakes = (far: number, since: number): number => {
  const { lasts, near } = row.quake,
    s = since - far / row.sound;
  return s < 0 || s > lasts ? 0 : (1 - s / lasts) ** 2 * Math.min(1, (near / Math.max(1, far)) ** 1.2);
};
/** Black on a wall or on the ground, that rain and time take away: its middle, which way it faces (east, north), or up, and since when. */
export interface Soot {
  x: number;
  y: number;
  z: number;
  out: readonly [number, number] | null;
  wide: number;
  high: number;
  t: number;
}
const FLUSH = 0.4,
  INSIDE = 1.2;
/** A wall is drawn in pieces between its windows and corners: from where to where it goes on in one line, in metres along the piece `k`. */
const whole = (walls: ArrayLike<number>, k: number): [from: number, to: number] => {
  const x = walls[k],
    y = walls[k + 1],
    long = Math.hypot(walls[k + 2] - x, walls[k + 3] - y),
    ex = (walls[k + 2] - x) / long,
    ey = (walls[k + 3] - y) / long,
    flush: [number, number][] = [];
  for (let n = 0; n + 3 < walls.length; n += 4) {
    const [a, b] = [0, 2].map((o) => {
      const dx = walls[n + o] - x,
        dy = walls[n + o + 1] - y;
      return Math.abs(dx * ey - dy * ex) < FLUSH ? dx * ex + dy * ey : NaN;
    });
    if (!Number.isNaN(a + b)) flush.push([Math.min(a, b), Math.max(a, b)]);
  }
  let from = 0,
    to = long;
  for (let more = true; more; ) {
    more = false;
    for (const [a, b] of flush)
      if (a <= to + FLUSH && b >= from - FLUSH && (a < from || b > to)) {
        from = Math.min(from, a);
        to = Math.max(to, b);
        more = true;
      }
  }
  return [from, to];
};
/** Where on the drawn walls the nose or a wing met, whichever was first, and how much of a wall there is for it: it never hangs over the edge of a house. `walls` as x and y of both ends, one after the other; `top` is the height of the roof at a place. */
export const sooted = (
  walls: ArrayLike<number>,
  from: readonly { x: number; y: number; z: number; face: number }[],
  size: number,
  floor: number,
  top: (x: number, y: number) => number,
  t: number,
): Soot | null => {
  let best: { k: number; far: number; along: number; out: [number, number]; z: number; ex: number; ey: number } | null =
    null;
  for (const { x, y, z, face } of from)
    for (let c = Math.cos(face), s = Math.sin(face), k = 0; k + 3 < walls.length; k += 4) {
      const ax = walls[k] - x,
        ay = walls[k + 1] - y,
        long = Math.hypot(walls[k + 2] - walls[k], walls[k + 3] - walls[k + 1]),
        ex = (walls[k + 2] - walls[k]) / long,
        ey = (walls[k + 3] - walls[k + 1]) / long,
        cross = c * ey - s * ex;
      if (!long || Math.abs(cross) < 0.2) continue;
      const far = (ax * ey - ay * ex) / cross,
        along = (ax * s - ay * c) / cross,
        side = ey * c - ex * s > 0 ? -1 : 1;
      if (far >= 0 && far < (best?.far ?? row.soot.reach) && along >= 0 && along <= long)
        best = { k, far, along, out: [ey * side, -ex * side], z, ex, ey };
    }
  if (!best) return null;
  const { k, along, out, z, ex, ey } = best,
    [a, b] = whole(walls, k),
    wide = Math.min(row.soot.wide * size, b - a),
    at = Math.min(b - wide / 2, Math.max(a + wide / 2, along)),
    x = walls[k] + ex * at,
    y = walls[k + 1] + ey * at;
  const roof = Math.min(
      ...[-0.45, 0, 0.45].map((share) =>
        top(x + ex * wide * share - out[0] * INSIDE, y + ey * wide * share - out[1] * INSIDE),
      ),
    ),
    high = Math.min(row.soot.high * size, roof - floor);
  return high < 1.5 || wide < 1.5
    ? null
    : { x, y, z: Math.min(roof - high / 2, Math.max(floor + high / 2, z)), out, wide, high, t };
};
/** What is left of it after so many seconds: nothing, and the stand gets its plane back when nothing is. */
export const over = (since: number): boolean => since > row.lies || since < 0;
