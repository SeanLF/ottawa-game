import rules from "./life.json" with { type: "json" };

export interface Stop { line: number; k: number; x: number; y: number; ux: number; uy: number; left: number; right: number; level: number }
export const STEP = 5;
const STRIDE = 9;
export const lane = new Map<string, Stop>();
const named = (line: number, k: number) => `${line}:${k}`;
export const learn = (rows: Float32Array): Stop[] => {
  const out: Stop[] = [];
  for (let o = 0; o < rows.length; o += STRIDE) {
    const [line, k, x, y, ux, uy, left, right, level] = rows.subarray(o, o + STRIDE), stop = { line, k, x, y, ux, uy, left, right, level };
    lane.set(named(line, k), stop);
    out.push(stop);
  }
  return out;
};
export interface Ride { line: number; s: number; forth: boolean; side: number }
export interface At { x: number; y: number; z: number; face: number }
export interface Placed { side: 1 | -1; hut: number; bench: boolean; stairs: boolean; fire: boolean }
export const placed = ({ k: from, x, y, ux, uy }: Stop, o = 0): Placed => {
  const { stairs, huts, benches, fire, downtown, alone } = rules.winter, k = from + o, ways = k % stairs.every === stairs.at;
  for (const [px, py, side] of downtown) {
    const far = (x - px) * ux + (y - py) * uy;
    if (Math.abs(far) > alone + STEP || Math.abs((y - py) * ux - (x - px) * uy) > alone / 3) continue;
    const part = Math.round(far / STEP) + o;
    return { side: side > 0 ? 1 : -1, hut: [-1, 1].indexOf(part), bench: Math.abs(part) === 3, stairs: ways, fire: part === 0 };
  }
  return { side: Math.floor(k / stairs.every) % 2 ? 1 : -1, hut: huts.at.indexOf(k % huts.every), bench: k % benches.every === benches.at, stairs: ways, fire: k % huts.every === fire.at };
};
export type Edges = [left: number, right: number];
export const wide = (stop: Stop) => stop.left + stop.right >= rules.winter.narrowest;
export const roundThings = (stop: Stop, edge: number): Edges => {
  const out: Edges = [edge, edge], { huts, benches } = rules.winter;
  if (wide(stop)) for (const o of [-1, 0, 1]) { const p = placed(stop, o), at = p.side > 0 ? 0 : 1; if (p.hut >= 0) out[at] = Math.max(out[at], huts.clear); if (p.bench) out[at] = Math.max(out[at], benches.clear); }
  return out;
};
export const across = (stop: Stop, side: number, [left, right]: Edges): number => {
  const high = stop.left - left, low = right - stop.right;
  return high <= low ? (high + low) / 2 : (high + low) / 2 + side * (high - low) / 2;
};
export const whereOn = (known: ReadonlyMap<string, Stop>, ride: Ride, edges: (stop: Stop) => Edges): At | null => {
  const k = Math.floor(ride.s), a = known.get(named(ride.line, k)), b = known.get(named(ride.line, k + 1));
  if (!a || !b) return null;
  const t = ride.s - k, side = ride.forth ? -ride.side : ride.side, spot = (n: Stop) => { const o = across(n, side, edges(n)); return [n.x - n.uy * o, n.y + n.ux * o] as const; }, [ax, ay] = spot(a), [bx, by] = spot(b), way = Math.atan2(by - ay, bx - ax);
  return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, z: a.level + (b.level - a.level) * t, face: ride.forth ? way : way + Math.PI };
};
export const onward = (known: ReadonlyMap<string, Stop>, ride: Ride, metres: number): Ride => {
  const s = ride.s + (ride.forth ? 1 : -1) * metres / STEP, k = Math.floor(s);
  return known.has(named(ride.line, k)) && known.has(named(ride.line, k + 1)) ? { ...ride, s } : { ...ride, forth: !ride.forth };
};
