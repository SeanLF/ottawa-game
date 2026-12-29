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
const SQUARE = 32,
  EVERY = 4,
  AROUND = 8;
const squareOf = (x: number, y: number): number => Math.floor(x / SQUARE) * 65536 + Math.floor(y / SQUARE);
export const tubeSquares = (path: Path): Set<number> => {
  const out = new Set<number>();
  for (let s = 0; s <= (path.far.at(-1) ?? 0); s += EVERY) {
    const p = spot(path, s);
    if (p.kind !== TUNNEL) continue;
    for (const dx of [-AROUND, AROUND]) for (const dy of [-AROUND, AROUND]) out.add(squareOf(p.x + dx, p.y + dy));
  }
  return out;
};
let tubes: { path: Path; squares: Set<number> }[] = [];
export const setTubePaths = (list: Path[]): void => {
  tubes = list.map((path) => ({ path, squares: tubeSquares(path) }));
};
export const inTube = (x: number, y: number): RailLimit | null => {
  const here = squareOf(x, y);
  for (const { path, squares } of tubes) {
    const r = squares.has(here) ? railLimits(path, x, y) : null;
    if (r && spot(path, r.s).kind === TUNNEL) return r;
  }
  return null;
};
