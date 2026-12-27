import { z } from "zod";
import raw from "./grenades.json" with { type: "json" };

const amount = z.number().positive();
/** `starts` with him, `holds` at most, and `wave` more after each wave. `fuse` and `every` in seconds; `fast` and `lifts` are how it leaves his hand, in metres a second; `bounces` and `rolls` what is left of its speed upward and along when it meets the ground. Within `kills` metres it does its whole `blow` (1 is a pistol), from there less, and nothing past `reaches`; within `hurts` it hurts him too. `far` is how far it is heard by the undead. */
export const grenades = z
  .strictObject({
    starts: amount.int(),
    holds: amount.int(),
    wave: amount.int(),
    fuse: amount,
    every: amount,
    fast: amount,
    lifts: amount,
    bounces: amount.max(1),
    rolls: amount.max(1),
    kills: amount,
    reaches: amount,
    blow: amount,
    hurts: amount,
    far: amount,
  })
  .parse(raw);
const FALL = 9.8,
  SIZE = 0.05,
  STEP = 1 / 60;
export interface Flight {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number /** Seconds since it left his hand. */;
  age: number;
}
/** From his hand, along his look: east, north, up. */
export const thrown = (x: number, y: number, z: number, [ex, ny, up]: readonly [number, number, number]): Flight => ({
  x,
  y,
  z,
  vx: ex * grenades.fast,
  vy: ny * grenades.fast,
  vz: up * grenades.fast + grenades.lifts,
  age: 0,
});
/** On its way for `dt` seconds, in steps so small that a slow picture does not carry it through a wall. */
export const flown = (
  from: Flight,
  dt: number,
  ground: (x: number, y: number) => number,
  wall: (x: number, y: number) => boolean,
): Flight => {
  let f = from;
  for (let left = Math.min(dt, 0.25); left > 1e-6; left -= STEP) {
    const s = Math.min(left, STEP),
      vz = f.vz - FALL * s,
      x = f.x + f.vx * s,
      y = f.y + f.vy * s,
      inX = wall(x, f.y),
      inY = wall(f.x, y),
      stops = inX || inY || wall(x, y),
      vx = inX || (stops && !inY) ? -f.vx * grenades.bounces : f.vx,
      vy = inY || (stops && !inX) ? -f.vy * grenades.bounces : f.vy;
    f = { x: stops ? f.x : x, y: stops ? f.y : y, z: f.z + vz * s, vx, vy, vz, age: f.age + s };
    const low = ground(f.x, f.y) + SIZE;
    if (f.z <= low)
      f = {
        ...f,
        z: low,
        vx: f.vx * grenades.rolls,
        vy: f.vy * grenades.rolls,
        vz: f.vz < -1 ? -f.vz * grenades.bounces : 0,
      };
  }
  return f;
};
/** What somebody so many metres from it feels: its whole blow near it, nothing at the edge. */
export const felt = (far: number): number =>
  grenades.blow * Math.max(0, Math.min(1, (grenades.reaches - far) / (grenades.reaches - grenades.kills)));
/** Whether a wall stands between two places on the ground. */
export const hidden = (
  a: { x: number; y: number },
  b: { x: number; y: number },
  wall: (x: number, y: number) => boolean,
): boolean => {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.4);
  for (let k = 1; k < n; k += 1) if (wall(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n)) return true;
  return false;
};
