import rules from "./slope.json" with { type: "json" };

export type Overhead = (x: number, y: number) => { z: number; edge: number } | null;
const { room, slant, soft } = rules.shelter;
export const fromEdge = (ring: ArrayLike<number>[], x: number, y: number): number => {
  let best = Infinity;
  for (let k = 1; k < ring.length; k += 1) {
    const [ax, ay] = [ring[k - 1][0], ring[k - 1][1]],
      ux = ring[k][0] - ax,
      uy = ring[k][1] - ay,
      t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1)));
    best = Math.min(best, Math.hypot(ax + ux * t - x, ay + uy * t - y));
  }
  return best;
};
export const shelter = (
  ground: Float32Array,
  n: number,
  x0: number,
  y0: number,
  over: Overhead | null,
): Float32Array => {
  const out = new Float32Array(n * n);
  if (over)
    for (let k = 0; k < n * n; k += 1) {
      const roof = over(x0 + (k % n) * 2, y0 + Math.floor(k / n) * 2),
        high = roof ? roof.z - ground[k] : 0;
      if (roof && high > room) out[k] = Math.max(0, Math.min(1, (roof.edge - slant * high) / soft));
    }
  return out;
};
