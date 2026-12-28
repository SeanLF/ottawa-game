export const CELL = 0.5;
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export interface Grid {
  box: Box;
  w: number;
  h: number;
  heights: Float32Array<ArrayBuffer>;
}
const EPS = 1e-9;
const lay = ({ box, w, h, heights }: Grid, triangles: ArrayLike<number>, k: number): void => {
  const ax = triangles[k],
    ay = triangles[k + 1],
    ah = triangles[k + 2],
    bx = triangles[k + 3],
    by = triangles[k + 4],
    bh = triangles[k + 5],
    cx = triangles[k + 6],
    cy = triangles[k + 7],
    ch = triangles[k + 8],
    area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  if (Math.abs(area) < EPS) return;
  const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - box.x0) / CELL - 0.5 - EPS)),
    i1 = Math.min(w - 1, Math.floor((Math.max(ax, bx, cx) - box.x0) / CELL - 0.5 + EPS)),
    j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - box.y0) / CELL - 0.5 - EPS)),
    j1 = Math.min(h - 1, Math.floor((Math.max(ay, by, cy) - box.y0) / CELL - 0.5 + EPS));
  for (let j = j0; j <= j1; j += 1)
    for (let i = i0; i <= i1; i += 1) {
      const x = box.x0 + (i + 0.5) * CELL,
        y = box.y0 + (j + 0.5) * CELL,
        wa = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area,
        wb = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area,
        wc = 1 - wa - wb;
      if (wa < -EPS || wb < -EPS || wc < -EPS) continue;
      const high = wa * ah + wb * bh + wc * ch,
        at = j * w + i;
      if (Number.isNaN(heights[at]) || high > heights[at]) heights[at] = high;
    }
};
export const gridOf = (box: Box, triangles: ArrayLike<number>): Grid => {
  const w = Math.max(1, Math.ceil((box.x1 - box.x0) / CELL)),
    h = Math.max(1, Math.ceil((box.y1 - box.y0) / CELL)),
    grid = { box: { ...box }, w, h, heights: new Float32Array(w * h).fill(Number.NaN) };
  for (let k = 0; k + 8 < triangles.length; k += 9) lay(grid, triangles, k);
  return grid;
};
export const heightAt = ({ box, w, h, heights }: Grid, x: number, y: number): number | null => {
  const i = Math.floor((x - box.x0) / CELL),
    j = Math.floor((y - box.y0) / CELL);
  if (i < 0 || j < 0 || i >= w || j >= h) return null;
  const high = heights[j * w + i];
  return Number.isNaN(high) ? null : high;
};
