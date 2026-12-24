export type Solid = (x: number, y: number) => unknown;
const around = (r: number, n: number) => Array.from({ length: n }, (_, k): [number, number] => [Math.cos(k * 2 * Math.PI / n) * r, Math.sin(k * 2 * Math.PI / n) * r]);
const tight = around(1, 4), cells = [-4, -3, -2, -1, 0, 1, 2, 3, 4], wide = cells.flatMap((i) => cells.map((j): [number, number] => [i, j])).filter(([i, j]) => Math.hypot(i, j) <= 4.5);
export const roomy = (solid: Solid, x: number, y: number) => !wide.some(([i, j]) => solid(x + i, y + j));
const nearest = (solid: Solid, x: number, y: number, probes: [number, number][], reach: number): [number, number] | null => {
  for (let r = 0; r < reach; r += 1) for (const [i, j] of r ? around(r, Math.ceil(r * 5.2)) : [[0, 0]]) if (!probes.some(([a, b]) => solid(x + i + a, y + j + b))) return [x + i, y + j];
  return null;
};
export const landing = (solid: Solid, x: number, y: number): [number, number] => nearest(solid, x, y, wide, 40) ?? nearest(solid, x, y, tight, 40) ?? [x, y];
export const beside = (solid: Solid, x: number, y: number): [number, number] => nearest(solid, x, y, wide, 6) ?? nearest(solid, x, y, tight, 40) ?? [x, y];
