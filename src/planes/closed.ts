import { bends, type Craft, type Helm, type Run } from "./run.ts";

export const CLOSED = { x: -52, y: 387, far: 1050, high: 600 };
const ROOM = 110,
  FALLS = 1.7,
  OVER = 70,
  CLIMBS = 0.6,
  wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
interface Spot {
  x: number;
  y: number;
}
const nearest = (
  { x, y }: Spot,
  { face, v, craft }: { face: number; v: number; craft: Craft },
  side: 1 | -1,
): number => {
  const r = Math.abs(v) / bends({ craft, v }),
    cx = x - Math.sin(face) * r * side - CLOSED.x,
    cy = y + Math.cos(face) * r * side - CLOSED.y;
  return Math.abs(Math.hypot(cx, cy) - r);
};
export const turned = (at: Spot, run: Run, helm: Helm): Helm | null => {
  if (run.down) return null;
  const dx = at.x - CLOSED.x,
    dy = at.y - CLOSED.y,
    far = Math.hypot(dx, dy),
    comes = dx * Math.cos(run.face) + dy * Math.sin(run.face) < 0,
    left = nearest(at, run, 1),
    right = nearest(at, run, -1),
    inside = far < CLOSED.far + ROOM / 2;
  if (!inside && (!comes || Math.max(left, right) > CLOSED.far + ROOM)) return null;
  const sinks = Math.max(0, -Math.sin(run.pitch) * run.v) * FALLS;
  if (run.lift - sinks > CLOSED.high + OVER) return null;
  if (!inside)
    return {
      ...helm,
      side: left > right ? -1 : 1,
      look: run.face,
      ahead: Math.max(0, helm.ahead),
      ...(Math.max(left, right) < CLOSED.far + ROOM / 2 && { tilt: CLIMBS, up: 0 }),
    };
  const out = wrap(Math.atan2(dy, dx) - run.face);
  return {
    ahead: 1,
    side: run.lift > CLOSED.high ? 0 : -Math.max(-1, Math.min(1, out * 2)),
    hurry: helm.hurry,
    up: 0,
    tilt: CLIMBS,
    look: run.face,
  };
};
export const LAND = { west: -24576, south: -24576, east: 24576, north: 20480 };
const SHORT = 2600;
export const open = ({ x, y }: Spot, lift: number): boolean =>
  (Math.hypot(x - CLOSED.x, y - CLOSED.y) > CLOSED.far + ROOM / 2 || lift > CLOSED.high + OVER) &&
  x > LAND.west + SHORT &&
  x < LAND.east - SHORT &&
  y > LAND.south + SHORT &&
  y < LAND.north - SHORT;
export const back = ({ x, y }: Spot, run: Run, helm: Helm): Helm | null => {
  const room = SHORT + run.v / bends(run),
    out = [
      x > LAND.east - room ? 1 : x < LAND.west + room ? -1 : 0,
      y > LAND.north - room ? 1 : y < LAND.south + room ? -1 : 0,
    ];
  if (run.down || !(out[0] || out[1]) || Math.cos(run.face) * out[0] + Math.sin(run.face) * out[1] < -0.3) return null;
  return { ...helm, side: Math.max(-1, Math.min(1, -wrap(Math.atan2(-y, -x) - run.face) * 2)), look: run.face };
};
