export interface Way {
  kind: number;
  ends: [number, number];
  at: Float32Array;
  far: Float32Array;
  long: number;
  crowd: number;
  now?: number;
  open?: boolean;
}
export const makeWays = (raw: number[][], dense = 1): Way[] => {
  let points = 0;
  for (const row of raw) points += (row.length - 4) / 2;
  const at = new Float32Array(points * 2),
    far = new Float32Array(points),
    ways: Way[] = [];
  let p = 0;
  for (const [kind, a, b, busy, ...xy] of raw) {
    const n = xy.length / 2;
    at.set(xy, p * 2);
    for (let k = 1; k < n; k += 1)
      far[p + k] = far[p + k - 1] + Math.hypot(xy[k * 2] - xy[k * 2 - 2], xy[k * 2 + 1] - xy[k * 2 - 1]);
    ways.push({
      kind,
      ends: [a, b],
      at: at.subarray(p * 2, (p + n) * 2),
      far: far.subarray(p, p + n),
      long: far[p + n - 1],
      crowd: Math.min(7, 0.25 + busy * 0.16) * dense,
    });
    p += n;
  }
  return ways;
};
export const GRID = 64;
export const spot = (
  w: Way,
  s: number,
  to: [x: number, y: number, dx: number, dy: number] = [0, 0, 0, 0],
): [x: number, y: number, dx: number, dy: number] => {
  let k = 1;
  while (k < w.far.length - 1 && w.far[k] < s) k += 1;
  const ax = w.at[k * 2 - 2],
    ay = w.at[k * 2 - 1],
    l = w.far[k] - w.far[k - 1] || 1,
    dx = (w.at[k * 2] - ax) / l,
    dy = (w.at[k * 2 + 1] - ay) / l,
    t = Math.max(0, Math.min(l, s - w.far[k - 1]));
  to[0] = ax + dx * t;
  to[1] = ay + dy * t;
  to[2] = dx;
  to[3] = dy;
  return to;
};
export const middle = (w: Way): [x: number, y: number] => {
  const k = Math.floor(w.at.length / 4) * 2;
  return [w.at[k], w.at[k + 1]];
};
export const wayBy = (
  ways: readonly Way[],
  near: ReadonlyMap<string, ReadonlySet<number>>,
  x: number,
  y: number,
): [way: number, s: number] | null => {
  let best: [number, number] | null = null,
    most = 12;
  for (const k of near.get(`${Math.floor(x / GRID)},${Math.floor(y / GRID)}`) ?? []) {
    const w = ways[k];
    if (w.kind === 2) continue;
    for (let n = 1; n < w.far.length; n += 1) {
      const ax = w.at[n * 2 - 2],
        ay = w.at[n * 2 - 1],
        l = w.far[n] - w.far[n - 1] || 1,
        ux = (w.at[n * 2] - ax) / l,
        uy = (w.at[n * 2 + 1] - ay) / l,
        t = Math.max(0, Math.min(l, (x - ax) * ux + (y - ay) * uy)),
        d = Math.hypot(ax + ux * t - x, ay + uy * t - y);
      if (d < most) {
        most = d;
        best = [k, w.far[n - 1] + t];
      }
    }
  }
  return best;
};
