import { ShapeUtils, Vector2 } from "three";
import { among } from "../../../base/city-styles/city.ts";
import { rows as held, terraced } from "../terraces/terrace-heights.ts";
import areas from "./paving-areas.json" with { type: "json" };

const rows = [...areas, ...held],
  heights = new Map<object, ReturnType<typeof terraced>>(held.map((row) => [row, terraced(row)]));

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
const contains = (ring: number[][], x: number, y: number, i: number, inner = false) => {
  for (const t of inner ? innerTris[i] : tris[i]) {
    let least = Infinity,
      most = -Infinity;
    for (let k = 0; k < 3; k += 1) {
      const u = ring[t[k]],
        v = ring[t[(k + 1) % 3]],
        turn = (v[0] - u[0]) * (y - u[1]) - (v[1] - u[1]) * (x - u[0]);
      least = Math.min(least, turn);
      most = Math.max(most, turn);
    }
    if (least >= -1e-7 || most <= 1e-7) return true;
  }
  return false;
};
const levelled = (
  r: (typeof areas)[number],
  was: number,
  x: number,
  y: number,
  sample: (x: number, y: number) => number,
): number | undefined => {
  const within = contains(r.inner, x, y, areas.indexOf(r), true);
  if (r.keep && !within) return undefined;
  const near = r.polygon
      .map((a, i) => segment(x, y, a, r.polygon[(i + 1) % r.polygon.length]))
      .sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0],
    edge = Math.hypot(near[0] - x, near[1] - y),
    distance = Math.min(
      ...r.inner.map((a, i) => {
        const p = segment(x, y, a, r.inner[(i + 1) % r.inner.length]);
        return Math.hypot(p[0] - x, p[1] - y);
      }),
    ),
    base = r.floor + (was - r.floor) * Math.max(0, Math.min(1, (r.gradeNorth - y) / (r.gradeNorth - r.gradeSouth))),
    blend = within ? 0 : distance / (distance + edge || 1);
  return base + ((near[2] ?? sample(...(near as [number, number]))) - base) * blend;
};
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
    const z = "gradeNorth" in r ? levelled(r, source[k], x, y, sample) : heights.get(r)?.laid(x, y);
    if (z === undefined) continue;
    if (out === source) out = source.slice();
    out[k] = z;
  }
  return out;
};
