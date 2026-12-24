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
export const across = (stop: Stop, side: number, edge: number): number => {
  const middle = (stop.left - stop.right) / 2, half = Math.max(0, (stop.left + stop.right) / 2 - edge);
  return middle + side * half;
};
export const whereOn = (known: ReadonlyMap<string, Stop>, ride: Ride, edge: number): At | null => {
  const k = Math.floor(ride.s), a = known.get(named(ride.line, k)), b = known.get(named(ride.line, k + 1));
  if (!a || !b) return null;
  const t = ride.s - k, side = ride.forth ? -ride.side : ride.side, spot = (n: Stop) => { const o = across(n, side, edge); return [n.x - n.uy * o, n.y + n.ux * o] as const; }, [ax, ay] = spot(a), [bx, by] = spot(b), way = Math.atan2(by - ay, bx - ax);
  return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, z: a.level + (b.level - a.level) * t, face: ride.forth ? way : way + Math.PI };
};
export const onward = (known: ReadonlyMap<string, Stop>, ride: Ride, metres: number): Ride => {
  const s = ride.s + (ride.forth ? 1 : -1) * metres / STEP, k = Math.floor(s);
  return known.has(named(ride.line, k)) && known.has(named(ride.line, k + 1)) ? { ...ride, s } : { ...ride, forth: !ride.forth };
};
