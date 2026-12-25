/** A horse without a rider. `bolts`: since when it runs away from what hurt it, and which way. */
export interface Loose { kind: number; x: number; y: number; z: number; face: number; bolts?: { since: number; way: number } }
const LASTS = 9, PACE = 10.5, TURNS = 3.2, TRIES = [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8, 2.6, -2.6], LOOKS = 4;
/** Away from him, faster than any officer; round what stands in its way; then it stands again. */
export const bolt = (b: Loose, t: number, dt: number, open: (x: number, y: number) => boolean): boolean => {
  if (!b.bolts || t - b.bolts.since > LASTS) { b.bolts = undefined; return false; }
  const { way } = b.bolts, go = TRIES.find((q) => open(b.x + Math.cos(way + q) * LOOKS, b.y + Math.sin(way + q) * LOOKS) && open(b.x + Math.cos(way + q) * 1.5, b.y + Math.sin(way + q) * 1.5));
  if (go === undefined) { b.bolts.way += Math.PI / 2; return true; }
  const off = Math.atan2(Math.sin(way + go - b.face), Math.cos(way + go - b.face)), pace = PACE * Math.min(1, 0.25 + (t - b.bolts.since) * 1.2) * (Math.abs(off) > 1 ? 0.3 : 1), x = b.x + Math.cos(b.face) * pace * dt, y = b.y + Math.sin(b.face) * pace * dt;
  b.face += Math.max(-TURNS * dt, Math.min(TURNS * dt, off));
  if (open(x, y)) { b.x = x; b.y = y; }
  return true;
};
