export type Edge = readonly [x: number, y: number, z: number, ground: number];
/** Pieces of a deck's edge where a road goes on, as metres along the edge from its first point. */
export type Open = readonly (readonly [from: number, to: number])[];
export const TALL_ENOUGH = 1.6;
const SHORT = 0.05;
/** The pieces of a deck's edge that carry a wall: high over the ground, and never across the end where a road goes on. */
export const parapets = (ring: readonly Edge[], open: Open = []): [Edge, Edge][] => {
  const out: [Edge, Edge][] = [];
  let far = 0;
  for (let k = 1; k < ring.length; k += 1) {
    const a = ring[k - 1], b = ring[k], long = Math.hypot(b[0] - a[0], b[1] - a[1]), from = far;
    far += long;
    if (Math.max(a[2] - a[3], b[2] - b[3]) <= TALL_ENOUGH || long <= SHORT) continue;
    const at = (s: number): Edge => { const t = (s - from) / long, mix = (c: 0 | 1 | 2 | 3) => a[c] + (b[c] - a[c]) * t; return [mix(0), mix(1), mix(2), mix(3)]; };
    let s = from;
    for (const [lo, hi] of open.filter(([lo, hi]) => hi > from && lo < far).sort((p, q) => p[0] - q[0])) { if (lo - s > SHORT) out.push([s === from ? a : at(s), at(lo)]); s = Math.max(s, hi); }
    if (far - s > SHORT) out.push([s === from ? a : at(s), b]);
  }
  return out;
};
/** Does this corner of a deck's edge lie inside an end where a road goes on? */
export const within = (ring: readonly Edge[], open: Open, p: Edge): boolean => {
  let far = 0;
  for (let k = 0; k < ring.length; k += 1) {
    if (k) far += Math.hypot(ring[k][0] - ring[k - 1][0], ring[k][1] - ring[k - 1][1]);
    if (ring[k][0] === p[0] && ring[k][1] === p[1] && open.some(([lo, hi]) => far > lo + 0.3 && far < hi - 0.3)) return true;
  }
  return false;
};
