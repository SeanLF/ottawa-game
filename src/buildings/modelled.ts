import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  type InterleavedBufferAttribute,
  type Matrix4,
  Ray,
  Vector3,
} from "three";
import { MeshBVH } from "three-mesh-bvh";
import type { Outline } from "../core/around.ts";
import { area, within } from "../design/polygon.ts";
import type { Edges } from "../core/room.ts";
import { type Box, GAP, HEAD, type Solid, WAIST } from "../core/solids.ts";

/** Triangles, nine numbers each: corners as x east, y north, z over the sea. */
export type Shape = Float32Array;
interface Drawn {
  position: BufferAttribute | InterleavedBufferAttribute;
  index: ArrayLike<number>;
  matrix: Matrix4;
}
export const shapeOf = (parts: readonly Drawn[]): Shape => {
  const at = new Float32Array(parts.reduce((n, { index }) => n + index.length, 0) * 3),
    p = new Vector3();
  let to = 0;
  for (const { position, index, matrix } of parts)
    for (let k = 0; k < index.length; k += 1) {
      p.fromBufferAttribute(position, index[k]).applyMatrix4(matrix);
      at[to] = p.x;
      at[to + 1] = -p.z;
      at[to + 2] = p.y;
      to += 3;
    }
  return at;
};
/** What is known of a model besides its shape: the outlines it fills from the ground up, the floors it brings along, and the ground. */
export interface Stands {
  rings: readonly Outline[];
  floors: readonly Outline[][];
  ground: (x: number, y: number) => number | null;
}
/** Metres between two rays: COARSE, or finer over a small model, which gets ACROSS of them. PIECE: the longest piece of wall with one top. */
const ACROSS = 80,
  FINE = 0.25,
  COARSE = 0.5,
  PIECE = 3,
  INSIDE = [0.3, 0.8, 1.4],
  EVEN = 1.3,
  DEEP = 1,
  BITE = 96;
/** On the ground the posts of around.ts hold him off, up to his feet at 3.5 m: roofs begin at LEAST over it, walls where his eyes are at EYES. */
const LEAST = 3.5,
  EYES = 5,
  DOWN = new Vector3(0, 0, -1),
  UP = new Vector3(0, 0, 1);
/** For each spot the roof, the lowest thing over the ground, and from which height of his feet on it is there for him. */
interface Grid {
  min: Vector3;
  max: Vector3;
  step: number;
  wide: number;
  deep: number;
  top: Float32Array;
  foot: Float32Array;
  from: Float32Array;
}
/** Rays from above, once, give the roof, and rays from below what hangs over free ground. */
function* rays(at: Shape, { rings, floors, ground }: Stands): Generator<void, Grid | null> {
  const g = new BufferGeometry().setAttribute("position", new BufferAttribute(at, 3));
  g.computeBoundingBox();
  const box = g.boundingBox;
  if (!at.length || !box) return null;
  const { min, max } = box,
    step = Math.min(COARSE, Math.max(FINE, Math.max(max.x - min.x, max.y - min.y) / ACROSS)),
    wide = Math.ceil((max.x - min.x) / step),
    deep = Math.ceil((max.y - min.y) / step),
    many = wide * deep;
  const top = new Float32Array(many).fill(-Infinity),
    foot = new Float32Array(many).fill(Infinity),
    from = new Float32Array(many).fill(Infinity);
  const tree = new MeshBVH(g, { indirect: true }),
    ray = new Ray(),
    hit = (x: number, y: number, z: number, way: Vector3): number | undefined => {
      ray.origin.set(x, y, z);
      ray.direction.copy(way);
      return tree.raycastFirst(ray, DoubleSide)?.point.z;
    };
  yield;
  for (let k = 0; k < many; k += 1) {
    if (k % BITE === BITE - 1) yield;
    const x = min.x + ((k % wide) + 0.5) * step,
      y = min.y + (Math.floor(k / wide) + 0.5) * step,
      roof = hit(x, y, max.z + 1, DOWN),
      floor = ground(x, y) ?? min.z;
    if (roof === undefined || roof < floor + LEAST) continue;
    if (rings.some((r) => within([r], x, y))) {
      foot[k] = -Infinity;
      from[k] = floor + LEAST - HEAD;
    } else if (floors.some((f) => within(f, x, y))) continue;
    else {
      foot[k] = hit(x, y, floor + HEAD, UP) ?? roof;
      from[k] = foot[k] - HEAD;
    }
    top[k] = roof;
  }
  return { min, max, step, wide, deep, top, foot, from };
}
/** A model as a solid thing. It stops after every bite of rays, so that whoever asks can draw a picture in between. */
export function* modelled(at: Shape, stands: Stands): Generator<void, { solid: Solid; box: Box } | null> {
  const grid = yield* rays(at, stands);
  return grid && firmed(grid, stands);
}
const firmed = (
  { min, max, step, wide, deep, top, foot, from }: Grid,
  { rings, ground }: Stands,
): { solid: Solid; box: Box } => {
  const cell = (x: number, y: number): number => {
    const i = Math.floor((x - min.x) / step),
      j = Math.floor((y - min.y) / step);
    return i < 0 || j < 0 || i >= wide || j >= deep ? -1 : j * wide + i;
  };
  /** Between the rays a slope is a slope, and the edge of a tower stays an edge. */
  const roofAt = (x: number, y: number, k: number): number => {
    const u = (x - min.x) / step - 0.5,
      v = (y - min.y) / step - 0.5,
      i = Math.floor(u),
      j = Math.floor(v);
    if (i < 0 || j < 0 || i + 1 >= wide || j + 1 >= deep) return top[k];
    const o = j * wide + i,
      a = top[o],
      b = top[o + 1],
      c = top[o + wide],
      d = top[o + wide + 1],
      p = u - i,
      q = v - j;
    return Math.max(a, b, c, d) - Math.min(a, b, c, d) < EVEN * step
      ? (a * (1 - p) + b * p) * (1 - q) + (c * (1 - p) + d * p) * q
      : top[k];
  };
  const walls: number[] = [];
  for (const ring of rings) {
    const way = Math.sign(area(ring)) || 1;
    for (const [k, a] of ring.entries()) {
      const b = ring[(k + 1) % ring.length],
        long = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.max(1, Math.round(long / PIECE)),
        dx = (b[0] - a[0]) / long,
        dy = (b[1] - a[1]) / long,
        on = (s: number): [number, number] => [a[0] + dx * long * s, a[1] + dy * long * s];
      if (long < 0.1) continue;
      for (let q = 0; q < n; q += 1) {
        const mid = on((q + 0.5) / n),
          base = ground(...mid) ?? min.z,
          tops = [0.2, 0.5, 0.8].flatMap((s) => {
            const [x, y] = on((q + s) / n);
            return INSIDE.map((off) => {
              const spot = cell(x - dy * off * way, y + dx * off * way);
              return spot < 0 ? -Infinity : top[spot];
            });
          }),
          high = Math.max(...tops) - base;
        if (high > EYES)
          walls.push(
            ...(way > 0 ? [...on(q / n), ...on((q + 1) / n)] : [...on((q + 1) / n), ...on(q / n)]),
            EYES,
            high,
            base,
            0,
          );
      }
    }
  }
  const near: Edges = { edges: Float32Array.from(walls) };
  return {
    box: [min.x, min.y, max.x, max.y],
    solid: {
      top: (x, y, z, housed) => {
        const k = cell(x, y);
        return k >= 0 && (housed || z > from[k]) ? roofAt(x, y, k) : -Infinity;
      },
      under: (x, y, z) => {
        const k = cell(x, y);
        return (k >= 0 && foot[k] > z + WAIST ? foot[k] : Infinity) - HEAD - GAP;
      },
      near: () => near,
      holds: (x, y, z) =>
        [
          [0, 0],
          [DEEP, 0],
          [-DEEP, 0],
          [0, DEEP],
          [0, -DEEP],
        ].every(([a, b]) => {
          const k = cell(x + a, y + b);
          return k >= 0 && foot[k] < z + WAIST && top[k] > z + WAIST;
        }),
    },
  };
};
