import { placed, type Triple } from "./placed.ts";

export interface Glazing {
  turn: number;
  frame: readonly number[];
  rings: readonly (readonly number[])[];
  rim: { low: number; high: number; wide: number };
}
const heightAt = (rings: Glazing["rings"], inward: number): number => {
  const k = rings.findIndex(([at]) => at > inward);
  if (k < 0) return rings[rings.length - 1][1];
  if (k === 0) return rings[0][1];
  const [[a, low], [b, high]] = [rings[k - 1], rings[k]];
  return low + ((high - low) * (inward - a)) / (b - a);
};
export const onGlazing = (at: Triple, { turn, frame, rings, rim }: Glazing, off: number): boolean => {
  const [x, y, z] = placed(at, -turn),
    [x0, x1, z0, z1] = frame,
    inward = Math.min(x - x0, x1 - x, z - z0, z1 - z);
  if (Math.abs(inward) < rim.wide + off && y > rim.low - off && y < rim.high + off) return true;
  return inward > -off && Math.abs(y - heightAt(rings, inward)) < off;
};
