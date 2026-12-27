export interface Edges {
  edges?: Float32Array;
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
/** Whether a wall stands at this height: a wall over a way through ends at its ceiling. */
export const beside = (e: Float32Array, k: number, z: number): boolean => {
  const from = e[k + 4],
    base = e[k + 6];
  return z >= base + from - (from ? 0.3 : 9) && z <= base + e[k + 5] + 0.4;
};
export const wallsNear = (
  list: Iterable<Edges | undefined>,
  x: number,
  y: number,
  z: number,
  out: number[] = [],
): number[] => {
  out.length = 0;
  for (const t of list) {
    const e = t?.edges;
    if (e)
      for (const k of gridOf(e).get(key(Math.floor(x / CELL), Math.floor(y / CELL))) ?? [])
        if (beside(e, k, z)) out.push(e[k], e[k + 1], e[k + 2], e[k + 3]);
  }
  return out;
};
export const farFromWalls = (near: readonly number[], x: number, y: number): number => {
  let best = Infinity;
  for (let k = 0; k < near.length; k += 4) {
    const ax = near[k],
      ay = near[k + 1],
      dx = near[k + 2] - ax,
      dy = near[k + 3] - ay,
      u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * u, y - ay - dy * u));
  }
  return best;
};
const found: number[] = [];
export const clearOf = (
  list: Iterable<Edges | undefined>,
  x: number,
  y: number,
  z: number,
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

export interface Post {
  x: number;
  y: number;
  r: number /** The height of its foot, when that is known. */;
  z?: number /** Not as high as his head when he sits, such as a bench: the camera looks over it. */;
  low?: boolean;
  skirt?: number /** The nearest spot of a fence, and not a thing that stands alone. */;
  fence?: boolean /** What on wheels it is, if it is. */;
  what?: string;
}
export const offPosts = (posts: Iterable<Post>, x: number, y: number, me = 0.32): [number, number] => {
  for (const p of posts) {
    const dx = x - p.x,
      dy = y - p.y,
      far = Math.hypot(dx, dy),
      room = p.r + me;
    if (far >= room) continue;
    const nx = far > 0.01 ? dx / far : 1,
      ny = far > 0.01 ? dy / far : 0;
    x = p.x + nx * room;
    y = p.y + ny * room;
  }
  return [x, y];
};
export interface Box {
  x: number;
  y: number /** The height of the road under it, when that is known. */;
  z?: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  wide: number;
}
export const offBoxes = (boxes: Iterable<Box>, x: number, y: number, me = 0.35): [number, number] => {
  for (const b of boxes) {
    const ox = x - b.x,
      oy = y - b.y;
    if (Math.abs(ox) > 14 || Math.abs(oy) > 14) continue;
    const along = ox * b.dx + oy * b.dy,
      side = oy * b.dx - ox * b.dy,
      half = b.wide / 2 + me,
      to = b.front + me,
      from = b.rear - me;
    if (along >= to || along <= from || Math.abs(side) >= half) continue;
    const out = [half - side, half + side, to - along, along - from],
      k = out.indexOf(Math.min(...out)),
      a = k === 2 ? to : k === 3 ? from : along,
      s = k === 0 ? half : k === 1 ? -half : side;
    x = b.x + b.dx * a - b.dy * s;
    y = b.y + b.dy * a + b.dx * s;
  }
  return [x, y];
};
