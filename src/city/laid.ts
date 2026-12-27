import { among } from "../cities/city.ts";
import { ShapeUtils, Vector2 } from "three";
import rows from "./laid.json" with { type: "json" };
const bounds = rows.map((r) => [
  Math.min(...r.polygon.map((p) => p[0])),
  Math.min(...r.polygon.map((p) => p[1])),
  Math.max(...r.polygon.map((p) => p[0])),
  Math.max(...r.polygon.map((p) => p[1])),
]);
const innerTris = rows.map((r) =>
  ShapeUtils.triangulateShape(
    r.inner.map((p) => new Vector2(...p)),
    [],
  ),
);
const tris = rows.map((r) =>
  ShapeUtils.triangulateShape(
    r.polygon.map((p) => new Vector2(...p)),
    [],
  ),
);
/** A measured plaza replaces the grid, never the city data. Boundary levels are
 * sampled from the unchanged input so adjacent ground joins without a step. */
const segment = (x: number, y: number, a: number[], b: number[]) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)));
  return [a[0] + t * dx, a[1] + t * dy, ...(a.length > 2 ? [a[2] + t * (b[2] - a[2])] : [])];
};
export const laidAt = (x: number, y: number, style: string) =>
  rows.find(
    (r, i) =>
      among(r.styles, style) &&
      x >= bounds[i][0] &&
      y >= bounds[i][1] &&
      x <= bounds[i][2] &&
      y <= bounds[i][3] &&
      contains(r.polygon, x, y, i),
  );
// Three supplies polygon triangulation; the same triangles define inclusion.
const contains = (ring: number[][], x: number, y: number, i: number, inner = false) =>
  (inner ? innerTris[i] : tris[i]).some((t) => {
    const p = new Vector2(x, y),
      [a, b, c] = t.map((k) => new Vector2(...ring[k]));
    const cross = (u: Vector2, v: Vector2, w: Vector2) => (v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x);
    const s = [cross(a, b, p), cross(b, c, p), cross(c, a, p)];
    return s.every((v) => v >= -1e-7) || s.every((v) => v <= 1e-7);
  });
export const layGrid = (source: Float32Array, n: number, x0: number, y0: number, style: string): Float32Array => {
  if (
    !rows.some(
      (r, i) =>
        among(r.styles, style) &&
        x0 <= bounds[i][2] &&
        y0 <= bounds[i][3] &&
        x0 + (n - 1) * 2 >= bounds[i][0] &&
        y0 + (n - 1) * 2 >= bounds[i][1],
    )
  )
    return source;
  const sample = (x: number, y: number) => {
    const u = Math.max(0, Math.min(n - 1, (x - x0) / 2)),
      v = Math.max(0, Math.min(n - 1, (y - y0) / 2)),
      i = Math.min(n - 2, Math.floor(u)),
      j = Math.min(n - 2, Math.floor(v)),
      a = u - i,
      b = v - j;
    return (
      source[j * n + i] * (1 - a) * (1 - b) +
      source[j * n + i + 1] * a * (1 - b) +
      source[(j + 1) * n + i] * (1 - a) * b +
      source[(j + 1) * n + i + 1] * a * b
    );
  };
  let out = source;
  for (let k = 0; k < source.length; k++) {
    const x = x0 + (k % n) * 2,
      y = y0 + Math.floor(k / n) * 2,
      r = laidAt(x, y, style);
    if (!r) continue;
    const near = r.polygon
        .map((a, i) => segment(x, y, a, r.polygon[(i + 1) % r.polygon.length]))
        .sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0],
      edge = Math.hypot(near[0] - x, near[1] - y);
    const row = rows.indexOf(r),
      within = contains(r.inner, x, y, row, true),
      distance = Math.min(
        ...r.inner.map((a, i) => {
          const p = segment(x, y, a, r.inner[(i + 1) % r.inner.length]);
          return Math.hypot(p[0] - x, p[1] - y);
        }),
      ),
      base =
        r.floor + (source[k] - r.floor) * Math.max(0, Math.min(1, (r.gradeNorth - y) / (r.gradeNorth - r.gradeSouth))),
      blend = within ? 0 : distance / (distance + edge || 1);
    if (out === source) out = source.slice();
    out[k] = base + ((near[2] ?? sample(...(near as [number, number]))) - base) * blend;
  }
  return out;
};
