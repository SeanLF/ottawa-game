import {
  boxClearances,
  type BoxFootprint,
  nearestPoint,
  overlapsHeight,
  type RoundFootprint,
  roundClearance,
  type Span,
  type Line,
} from "./solid.ts";

export interface Edges {
  edges?: Float32Array;
  bodies?: Float32Array;
}
const CELL = 8,
  PAD = 1.5,
  grids = new WeakMap<Float32Array, Map<number, number[]>>();
const key = (i: number, j: number): number => (i + 32768) * 65536 + j + 32768;
const gridOf = (e: Float32Array): Map<number, number[]> => {
  const had = grids.get(e);
  if (had) return had;
  const made = new Map<number, number[]>();
  for (let k = 0; k < e.length; k += 8) {
    const x1 = Math.floor((Math.max(e[k], e[k + 2]) + PAD) / CELL),
      y1 = Math.floor((Math.max(e[k + 1], e[k + 3]) + PAD) / CELL);
    for (let i = Math.floor((Math.min(e[k], e[k + 2]) - PAD) / CELL); i <= x1; i += 1)
      for (let j = Math.floor((Math.min(e[k + 1], e[k + 3]) - PAD) / CELL); j <= y1; j += 1) {
        const old = made.get(key(i, j));
        if (old) old.push(k);
        else made.set(key(i, j), [k]);
      }
  }
  grids.set(e, made);
  return made;
};
export interface Body {
  feet: number;
  head: number;
}
export const STRIDE = { ground: 0.25, roof: 0.5 };
export const bodyAt = (floor: number, up: number, brow: number, stride = STRIDE.ground): Body => ({
  feet: floor + Math.max(up, stride),
  head: floor + up + brow,
});
const HOPS = 1.5;
export const rideAt = (floor: number, up: number, brow: number, stride = STRIDE.ground): Body => ({
  ...bodyAt(floor, up, brow, stride),
  ...(up < HOPS && { feet: floor + stride }),
});
export const beside = (e: Float32Array, k: number, z: number | Body): boolean => {
  const from = e[k + 4],
    base = e[k + 6],
    { feet, head } = typeof z === "number" ? { feet: z, head: z } : z;
  return overlapsHeight({ bottom: base + from - (from ? 0.3 : 9), top: base + e[k + 5] }, feet, head);
};
export const wallsNear = (
  list: Iterable<Edges | undefined>,
  x: number,
  y: number,
  z: number | Body,
  out: number[] = [],
): number[] => {
  out.length = 0;
  const at = key(Math.floor(x / CELL), Math.floor(y / CELL)),
    from = (e: Float32Array): void => {
      for (const k of gridOf(e).get(at) ?? []) if (beside(e, k, z)) out.push(e[k], e[k + 1], e[k + 2], e[k + 3]);
    };
  for (const t of list) {
    if (t?.edges) from(t.edges);
    if (t?.bodies) from(t.bodies);
  }
  return out;
};
export const farFromWalls = (near: readonly number[], x: number, y: number): number => {
  let best = Infinity;
  for (let k = 0; k < near.length; k += 4) {
    const [a, b] = nearestPoint([near[k], near[k + 1]], [near[k + 2], near[k + 3]], x, y);
    best = Math.min(best, Math.hypot(x - a, y - b));
  }
  return best;
};
const found: number[] = [];
export const clearOf = (
  list: Iterable<Edges | undefined>,
  x: number,
  y: number,
  z: number | Body,
  room = 0.7,
): [number, number] => {
  const near = wallsNear(list, x, y, z, found);
  for (let turn = 0; turn < 4; turn += 1) {
    let moved = false;
    for (let k = 0; k < near.length; k += 4) {
      const ax = near[k],
        ay = near[k + 1],
        dx = near[k + 2] - ax,
        dy = near[k + 3] - ay,
        l = dx * dx + dy * dy || 1,
        u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)),
        ox = x - ax - dx * u,
        oy = y - ay - dy * u,
        far = Math.hypot(ox, oy);
      if (far >= room - 1e-4) continue;
      const out = Math.sqrt(l),
        nx = far > 0.02 ? ox / far : dy / out,
        ny = far > 0.02 ? oy / far : -dx / out;
      x += nx * (room - far);
      y += ny * (room - far);
      moved = true;
    }
    if (!moved) break;
  }
  return [x, y];
};
export const around = <T>(tiles: Map<string, T>, cell: number, x: number, y: number): (T | undefined)[] => {
  const i = Math.floor(x / cell),
    j = Math.floor(y / cell),
    out: (T | undefined)[] = [];
  for (let a = i - 1; a <= i + 1; a += 1) for (let b = j - 1; b <= j + 1; b += 1) out.push(tiles.get(`${a},${b}`));
  return out;
};

export interface Post extends RoundFootprint {
  z?: number;
  low?: boolean;
  skirt?: number;
  fence?: boolean;
  what?: string;
  tall?: number;
  span?: Span;
  line?: Line;
  slides?: boolean;
}
export type Topped<T> = T & ({ span: Span } | { tall: number });
export const overPost = (post: Partial<Post>, lift: number): boolean => post.tall !== undefined && post.tall < lift;
export interface Stance {
  floor: number | null;
  up: number;
  high: number;
}
export const postStops = (post: Post, { floor, up, high }: Stance): boolean => {
  if (floor === null) return !overPost(post, up);
  const { feet, head } = bodyAt(floor, up, high, 0),
    top = (post.z ?? floor) + (post.tall ?? Infinity);
  return overlapsHeight(post.span ?? { bottom: -Infinity, top }, feet, head);
};
export const offPosts = (
  posts: Iterable<Post>,
  x: number,
  y: number,
  me = 0.32,
  level: number | Stance = 0,
): [number, number] => {
  const body = typeof level === "number" ? { floor: null, up: level, high: 0 } : level;
  for (const p of posts) {
    if (!postStops(p, body)) continue;
    const { dx, dy, far, reach, inside } = roundClearance(p, x, y, me);
    if (!inside) continue;
    const nx = far > 0.01 ? dx / far : 1,
      ny = far > 0.01 ? dy / far : 0;
    x = p.x + nx * reach;
    y = p.y + ny * reach;
  }
  return [x, y];
};
export interface Box extends BoxFootprint {
  z?: number;
  span?: Span;
  tall?: number;
}
export type Standing<T> = T & ({ span: Span } | { z: number; tall: number });
export const boxStops = (box: Standing<Box>, { floor, up, high }: Stance): boolean => {
  if (floor === null) return true;
  const { feet, head } = bodyAt(floor, up, high, 0),
    { z = floor, tall = Infinity, span = { bottom: z, top: z + tall } } = box;
  return overlapsHeight(span, feet, head);
};
export const offBoxes = (boxes: Iterable<Box>, x: number, y: number, me = 0.35): [number, number] => {
  for (const b of boxes) {
    if (Math.abs(x - b.x) > 14 || Math.abs(y - b.y) > 14) continue;
    const inBox = boxClearances(b, x, y, me);
    if (!inBox) continue;
    const { along, side, half, to, from } = inBox,
      out = [half - side, half + side, to - along, along - from],
      k = out.indexOf(Math.min(...out)),
      a = k === 2 ? to : k === 3 ? from : along,
      s = k === 0 ? half : k === 1 ? -half : side;
    x = b.x + b.dx * a - b.dy * s;
    y = b.y + b.dy * a + b.dx * s;
  }
  return [x, y];
};
