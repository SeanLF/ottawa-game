import type { Ride } from "../traffic/traffic";
import { ram } from "./ram.ts";

interface Spot {
  x: number;
  y: number;
}
/** Something with wheels that comes along the street or the rails. */
export interface Rolling extends Spot {
  z: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  wide: number;
  v: number;
  fleet?: string;
  model?: string;
  team?: Ride["team"];
}
export interface Blow {
  speed: number;
  vx: number;
  vy: number;
  up: number;
}
const { least, nose, body, graze, carries, aside, up } = ram.struck;
/** What a vehicle does to him on foot: full on with its front, a graze and a push with its flank, nothing when it only creeps. */
export const struck = (b: Rolling, him: Spot & { vx: number; vy: number }): Blow | null => {
  const ex = him.x - b.x,
    ey = him.y - b.y,
    a = ex * b.dx + ey * b.dy,
    l = ey * b.dx - ex * b.dy;
  if (a > b.front + body || a < b.rear - body || Math.abs(l) > b.wide / 2 + body) return null;
  const full = a > b.front - nose,
    side = l < 0 ? -1 : 1,
    speed = full ? b.v - (him.vx * b.dx + him.vy * b.dy) : b.v * graze;
  if (speed < least) return null;
  const on = full ? speed * carries : b.v * graze * 0.5,
    out = side * (full ? aside * Math.min(1, Math.abs(l) / (b.wide / 2)) : aside) * Math.min(speed, 8);
  return {
    speed,
    vx: b.dx * on - b.dy * out,
    vy: b.dy * on + b.dx * out,
    up: Math.min(up.most, up.from + speed * up.each),
  };
};
/** How long a driver has, in seconds, before he meets a child: from there on he stands, and the metres that he leaves in any case. */
const SEEN = 0.55,
  ROOM = 1.1;
/** Whether something is so near before a child that it has to stand this moment. */
export const halts = (b: Rolling, him: Spot): boolean => {
  const ex = him.x - b.x,
    ey = him.y - b.y,
    a = ex * b.dx + ey * b.dy,
    l = Math.abs(ey * b.dx - ex * b.dy);
  return a > b.rear - body && a < b.front + ROOM + b.v * SEEN && l < b.wide / 2 + body + 0.25;
};
/** Where a child stands beside it, the nearer side first. */
export const jumps = (b: Rolling, him: Spot): Spot[] => {
  const ex = him.x - b.x,
    ey = him.y - b.y,
    a = ex * b.dx + ey * b.dy,
    l = ey * b.dx - ex * b.dy,
    near = l < 0 ? -1 : 1,
    out = b.wide / 2 + body + 0.35;
  return [near, -near].map((s) => ({ x: b.x + b.dx * a - b.dy * s * out, y: b.y + b.dy * a + b.dx * s * out }));
};
