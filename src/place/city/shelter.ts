import rules from "./slope.json" with { type: "json" };

export type Overhead = (x: number, y: number) => { z: number; edge: number } | null;
const { room, slant, soft } = rules.shelter;
const distance = (ax: number, ay: number, bx: number, by: number, { x, y }: { x: number; y: number }) => {
  const ux = bx - ax,
    uy = by - ay,
    t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1)));
  return Math.hypot(ax + ux * t - x, ay + uy * t - y);
};
export const fromEdge = (ring: ArrayLike<number>[] | Float64Array, x: number, y: number): number => {
  const point = { x, y };
  let best = Infinity;
  if (ring instanceof Float64Array) {
    for (let k = 2; k < ring.length; k += 2)
      best = Math.min(best, distance(ring[k - 2], ring[k - 1], ring[k], ring[k + 1], point));
  } else
    for (let k = 1; k < ring.length; k++)
      best = Math.min(best, distance(ring[k - 1][0], ring[k - 1][1], ring[k][0], ring[k][1], point));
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
