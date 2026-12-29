export interface Above {
  deck: (x: number, y: number) => number | null;
  ground: (x: number, y: number) => number | null;
}
export const DECK = 1.15,
  SOIL = 0.5;
export const mouthHigh = (high: number, at: { deck: number | null; ground: number | null }): number =>
  at.deck !== null ? Math.min(high, at.deck - DECK) : at.ground !== null ? Math.min(high, at.ground - SOIL) : high;
export const mouthTop = (high: number, above: Above, x: number, y: number): number =>
  mouthHigh(high, { deck: above.deck(x, y), ground: above.ground(x, y) });
import { type Path, rail, spot, TUNNEL } from "./timetable.ts";
export interface RailLimit {
  floor: number;
  off: number;
  left: number;
  right: number;
  s: number;
}
export const railLimits = (path: Path, x: number, y: number, half = 2.2): RailLimit | null => {
  let best = Infinity,
    bs = 0;
  for (let k = 1; k < path.far.length; k += 1) {
    const ax = path.at[k * 2 - 2],
      ay = path.at[k * 2 - 1],
      bx = path.at[k * 2],
      by = path.at[k * 2 + 1],
      ux = bx - ax,
      uy = by - ay,
      len = ux * ux + uy * uy || 1,
      t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / len)),
      d = Math.hypot(x - (ax + ux * t), y - (ay + uy * t));
    if (d < best) {
      best = d;
      bs = path.far[k - 1] + (path.far[k] - path.far[k - 1]) * t;
    }
  }
  if (best > half + 1) return null;
  const p = spot(path, bs),
    off = (x - p.x) * p.dy - (y - p.y) * p.dx;
  if (p.kind !== TUNNEL && Math.abs(off) > half) return null;
  return { floor: rail(path, bs) - 0.17, off, left: half + off, right: half - off, s: bs };
};
let paths: Path[] = [];
export const setTubePaths = (list: Path[]): void => {
  paths = list;
};
export const inTube = (x: number, y: number): RailLimit | null => {
  for (const path of paths) {
    const r = railLimits(path, x, y);
    if (r && spot(path, r.s).kind === TUNNEL) return r;
  }
  return null;
};
