import * as THREE from "three";
export interface Grid { ground: Float32Array; n: number }
export interface Seat { z: number; gx: number; gy: number }
const STEP = 2, STEEP = Math.tan((35 * Math.PI) / 180);

export const drawnAt = ({ ground: G, n }: Grid, u: number, v: number): number => {
  const p = u / STEP, q = v / STEP, a = Math.max(0, Math.min(n - 2, Math.floor(p))), b = Math.max(0, Math.min(n - 2, Math.floor(q))), f = Math.max(0, Math.min(1, p - a)), g = Math.max(0, Math.min(1, q - b)), o = b * n + a;
  return f + g <= 1 ? G[o] + f * (G[o + 1] - G[o]) + g * (G[o + n] - G[o]) : G[o + n + 1] + (1 - f) * (G[o + n] - G[o + n + 1]) + (1 - g) * (G[o + 1] - G[o + n + 1]);
};
const rim = (r: number) => [[r, 0], [-r, 0], [0, r], [0, -r], [0.7 * r, 0.7 * r], [-0.7 * r, 0.7 * r], [0.7 * r, -0.7 * r], [-0.7 * r, -0.7 * r]];
export const seat = (grid: Grid, u: number, v: number, reach: number): Seat => {
  const r = Math.max(0.25, reach), most = (grid.n - 1) * STEP, at = (x: number, y: number) => drawnAt(grid, Math.max(0, Math.min(most, x)), Math.max(0, Math.min(most, y)));
  const gx = (at(u + r, v) - at(u - r, v)) / (2 * r), gy = (at(u, v + r) - at(u, v - r)) / (2 * r);
  let z = at(u, v);
  for (const [x, y] of rim(r)) z = Math.min(z, at(u + x, v + y) - gx * x - gy * y);
  return { z, gx, gy };
};
export const steep = ({ gx, gy }: Seat): boolean => Math.hypot(gx, gy) > STEEP;

const byte = (g: number) => Math.round((Math.max(-1, Math.min(1, g)) + 1) * 127);
export const lean = (turn: number, gx: number, gy: number): number => (((Math.round((turn / (Math.PI * 2)) * 256) % 256) + 256) % 256) + byte(gx) * 256 + byte(gy) * 65536;
export const unlean = `vec3 unlean(float c) { float t = mod(c, 256.0), b = floor(c / 256.0); return vec3(t / 256.0 * 6.2831853, mod(b, 256.0) / 127.0 - 1.0, floor(b / 256.0) / 127.0 - 1.0); }`;
export type Front = readonly [ax: number, ay: number, bx: number, by: number, ...rest: unknown[]];
export const across = (fronts: readonly Front[]) => { const lines = fronts.map(([ax, ay, bx, by]) => new THREE.Line3(new THREE.Vector3(ax, ay), new THREE.Vector3(bx, by))), p = new THREE.Vector3(), q = new THREE.Vector3(); return (x: number, y: number, wide: number) => lines.some((l) => l.closestPointToPoint(p.set(x, y, 0), true, q).distanceTo(p) < wide / 2 + 0.2); };
