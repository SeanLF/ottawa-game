export interface Field {
  x: number;
  y: number;
  wide: number;
  deep: number;
  triangles: Float32Array;
  start: Uint32Array;
  items: Uint32Array;
}
const SIZE = 4;
export const field = (list: number[]): Field => {
  const triangles = new Float32Array(list),
    n = triangles.length / 9;
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (let k = 0; k < triangles.length; k += 3) {
    x0 = Math.min(x0, triangles[k]);
    x1 = Math.max(x1, triangles[k]);
    y0 = Math.min(y0, triangles[k + 1]);
    y1 = Math.max(y1, triangles[k + 1]);
  }
  const wide = n ? Math.floor((x1 - x0) / SIZE) + 1 : 0,
    deep = n ? Math.floor((y1 - y0) / SIZE) + 1 : 0,
    cells: number[][] = Array.from({ length: wide * deep }, () => []);
  for (let k = 0; k < n; k += 1) {
    const [ax, ay, , bx, by, , cx, cy] = triangles.subarray(k * 9, k * 9 + 9),
      to = (v: number, from: number) => Math.floor((v - from) / SIZE);
    for (let v = to(Math.min(ay, by, cy), y0); v <= to(Math.max(ay, by, cy), y0); v += 1)
      for (let u = to(Math.min(ax, bx, cx), x0); u <= to(Math.max(ax, bx, cx), x0); u += 1) cells[v * wide + u].push(k);
  }
  const start = new Uint32Array(cells.length + 1);
  cells.forEach((c, k) => {
    start[k + 1] = start[k] + c.length;
  });
  return { x: x0, y: y0, wide, deep, triangles, start, items: new Uint32Array(cells.flat()) };
};
export const heightIn = (f: Field, x: number, y: number): number | null => {
  const u = Math.floor((x - f.x) / SIZE),
    v = Math.floor((y - f.y) / SIZE),
    t = f.triangles;
  if (!(u >= 0 && v >= 0 && u < f.wide && v < f.deep)) return null;
  let best: number | null = null;
  for (let i = f.start[v * f.wide + u]; i < f.start[v * f.wide + u + 1]; i += 1) {
    const k = f.items[i] * 9,
      ax = t[k],
      ay = t[k + 1],
      az = t[k + 2],
      ex = t[k + 3] - ax,
      ey = t[k + 4] - ay,
      gx = t[k + 6] - ax,
      gy = t[k + 7] - ay,
      full = ex * gy - ey * gx,
      px = x - ax,
      py = y - ay,
      p = (px * gy - py * gx) / full,
      q = (ex * py - ey * px) / full;
    if (!(p >= -1e-4 && q >= -1e-4 && p + q <= 1.0002)) continue;
    const z = az + (t[k + 5] - az) * p + (t[k + 8] - az) * q;
    if (best === null || z > best) best = z;
  }
  return best;
};
