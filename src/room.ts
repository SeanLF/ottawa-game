export interface Edges { edges?: Float32Array }
export const clearOf = (list: Iterable<Edges | undefined>, x: number, y: number, z: number, room = 0.7): [number, number] => {
  const near: number[][] = [];
  for (const t of list) {
    const e = t?.edges;
    if (!e) continue;
    for (let k = 0; k < e.length; k += 8) {
      const [ax, ay, bx, by, from, to, base] = e.subarray(k, k + 7);
      if (z < base + from - (from ? 0.3 : 9) || z > base + to + 0.4) continue;
      if (Math.min(ax, bx) - 1.5 > x || Math.max(ax, bx) + 1.5 < x || Math.min(ay, by) - 1.5 > y || Math.max(ay, by) + 1.5 < y) continue;
      near.push([ax, ay, bx, by]);
    }
  }
  for (let turn = 0; turn < 4; turn += 1) {
    let moved = false;
    for (const [ax, ay, bx, by] of near) {
      const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)), ox = x - ax - dx * u, oy = y - ay - dy * u, far = Math.hypot(ox, oy);
      if (far >= room - 1e-4) continue;
      const out = Math.sqrt(l), nx = far > 0.02 ? ox / far : dy / out, ny = far > 0.02 ? oy / far : -dx / out;
      x += nx * (room - far);
      y += ny * (room - far);
      moved = true;
    }
    if (!moved) break;
  }
  return [x, y];
};
export const around = <T>(tiles: Map<string, T>, cell: number, x: number, y: number): (T | undefined)[] => {
  const i = Math.floor(x / cell), j = Math.floor(y / cell), out: (T | undefined)[] = [];
  for (let a = i - 1; a <= i + 1; a += 1) for (let b = j - 1; b <= j + 1; b += 1) out.push(tiles.get(`${a},${b}`));
  return out;
};

export interface Post { x: number; y: number; r: number }
export const offPosts = (posts: Iterable<Post>, x: number, y: number, me = 0.32): [number, number] => {
  for (const p of posts) {
    const dx = x - p.x, dy = y - p.y, far = Math.hypot(dx, dy), room = p.r + me;
    if (far >= room) continue;
    const nx = far > 0.01 ? dx / far : 1, ny = far > 0.01 ? dy / far : 0;
    x = p.x + nx * room;
    y = p.y + ny * room;
  }
  return [x, y];
};
export interface Box { x: number; y: number; dx: number; dy: number; front: number; rear: number; wide: number }
export const offBoxes = (boxes: Iterable<Box>, x: number, y: number, me = 0.35): [number, number] => {
  for (const b of boxes) {
    const ox = x - b.x, oy = y - b.y;
    if (Math.abs(ox) > 14 || Math.abs(oy) > 14) continue;
    const along = ox * b.dx + oy * b.dy, side = oy * b.dx - ox * b.dy, half = b.wide / 2 + me, to = b.front + me, from = b.rear - me;
    if (along >= to || along <= from || Math.abs(side) >= half) continue;
    const out = [half - side, half + side, to - along, along - from], k = out.indexOf(Math.min(...out)), a = k === 2 ? to : k === 3 ? from : along, s = k === 0 ? half : k === 1 ? -half : side;
    x = b.x + b.dx * a - b.dy * s;
    y = b.y + b.dy * a + b.dx * s;
  }
  return [x, y];
};
