import type { Post } from "../../core/room.ts";
import type { Triple } from "../zombies/gun.ts";

export interface Met {
  far: number;
  normal: Triple;
}
export interface Car {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  wide: number;
  tall: number;
}
type Slab = readonly [from: number, to: number];
const boxed = (
  o: Triple,
  w: Triple,
  slabs: readonly [Slab, Slab, Slab],
  reach: number,
): { far: number; axis: number; sign: number } | null => {
  let near = 0,
    far = reach,
    axis = -1,
    sign = 0;
  for (let k = 0; k < 3; k += 1) {
    const [a, b] = slabs[k];
    if (Math.abs(w[k]) < 1e-9) {
      if (o[k] < a || o[k] > b) return null;
      continue;
    }
    const t0 = (a - o[k]) / w[k],
      t1 = (b - o[k]) / w[k],
      first = Math.min(t0, t1);
    if (first > near) {
      near = first;
      axis = k;
      sign = w[k] > 0 ? -1 : 1;
    }
    far = Math.min(far, Math.max(t0, t1));
    if (near > far) return null;
  }
  return axis < 0 ? null : { far: near, axis, sign };
};
const LOW = 0.56,
  BUS = 2.4;
/** Where a ball meets a car: a long low body and a shorter, narrower cabin on it; a bus is one box. The normal is in metres east, north and up. */
export const onCar = (
  from: Triple,
  way: Triple,
  reach: number,
  { x, y, z, dx, dy, front, rear, wide, tall }: Car,
): Met | null => {
  const ox = from[0] - x,
    oy = from[1] - y,
    o: Triple = [ox * dx + oy * dy, oy * dx - ox * dy, from[2] - z],
    w: Triple = [way[0] * dx + way[1] * dy, way[1] * dx - way[0] * dy, way[2]],
    long = front - rear,
    half = wide / 2;
  const parts: [Slab, Slab, Slab][] =
    tall > BUS
      ? [
          [
            [rear, front],
            [-half, half],
            [0.25, tall],
          ],
        ]
      : [
          [
            [rear, front],
            [-half, half],
            [0.18, tall * LOW],
          ],
          [
            [rear + long * 0.12, front - long * 0.3],
            [-half * 0.84, half * 0.84],
            [tall * LOW, tall],
          ],
        ];
  let best: Met | null = null;
  for (const part of parts) {
    const met = boxed(o, w, part, best?.far ?? reach);
    if (met) {
      const n = [0, 0, 0];
      n[met.axis] = met.sign;
      best = { far: met.far, normal: [n[0] * dx - n[1] * dy, n[0] * dy + n[1] * dx, n[2]] };
    }
  }
  return best;
};
const TREE = 3.2,
  THING = 1;
/** Where a ball meets a trunk or a thing in the street; `floor` is the ground there. */
export const onPost = (from: Triple, way: Triple, reach: number, p: Post, floor: number): Met | null => {
  const flat = way[0] ** 2 + way[1] ** 2,
    r = "skirt" in p ? p.r * 0.8 : p.r,
    dx = p.x - from[0],
    dy = p.y - from[1];
  if (flat < 1e-9) return null;
  const middle = (dx * way[0] + dy * way[1]) / flat,
    off = Math.abs(dx * way[1] - dy * way[0]) / Math.sqrt(flat);
  if (off > r) return null;
  const far = middle - Math.sqrt((r * r - off * off) / flat),
    up = from[2] + way[2] * far - floor;
  return far < 0 || far > reach || up < 0 || up > ("skirt" in p ? TREE : THING)
    ? null
    : { far, normal: [(from[0] + way[0] * far - p.x) / r, (from[1] + way[1] * far - p.y) / r, 0] };
};
