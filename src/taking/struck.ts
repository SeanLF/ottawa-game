import type { Ride } from "../traffic";
import { ram } from "./ram.ts";

interface Spot { x: number; y: number }
/** Something with wheels that comes along the street or the rails. */
export interface Rolling extends Spot { z: number; dx: number; dy: number; front: number; rear: number; wide: number; v: number; fleet?: string; model?: string; team?: Ride["team"] }
export interface Blow { speed: number; vx: number; vy: number; up: number }
const { least, nose, body, graze, carries, aside, up } = ram.struck;
/** What a vehicle does to him on foot: full on with its front, a graze and a push with its flank, nothing when it only creeps. */
export const struck = (b: Rolling, him: Spot & { vx: number; vy: number }): Blow | null => {
  const ex = him.x - b.x, ey = him.y - b.y, a = ex * b.dx + ey * b.dy, l = ey * b.dx - ex * b.dy;
  if (a > b.front + body || a < b.rear - body || Math.abs(l) > b.wide / 2 + body) return null;
  const full = a > b.front - nose, side = l < 0 ? -1 : 1, speed = full ? b.v - (him.vx * b.dx + him.vy * b.dy) : b.v * graze;
  if (speed < least) return null;
  const on = full ? speed * carries : b.v * graze * 0.5, out = side * (full ? aside * Math.min(1, Math.abs(l) / (b.wide / 2)) : aside) * Math.min(speed, 8);
  return { speed, vx: b.dx * on - b.dy * out, vy: b.dy * on + b.dx * out, up: Math.min(up.most, up.from + speed * up.each) };
};
