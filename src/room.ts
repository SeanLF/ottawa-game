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
