import { liftRule } from "./kerb-height.ts";
import type { Shape } from "./kerbs.worker.ts";
import { boundary, type Mesh } from "./mesh.ts";

type Height = (x: number, y: number) => number;
interface Heights {
  base: Height;
  top: Height;
}

const TURN = 0.5236,
  RAISED = 0.004,
  OUT = 0.15;

export const kerbEdges = (mesh: Mesh, road: Height): number[] => {
  const rim = boundary(mesh),
    { x, y } = mesh;
  let count = 0;
  for (let k = 0; k < rim.length; k += 3) {
    const a = rim[k],
      b = rim[k + 1],
      other = rim[k + 2],
      left = (x[b] - x[a]) * (y[other] - y[a]) - (y[b] - y[a]) * (x[other] - x[a]),
      p = left >= 0 ? a : b,
      q = left >= 0 ? b : a,
      dx = x[q] - x[p],
      dy = y[q] - y[p],
      long = Math.hypot(dx, dy);
    if (!(long > 1e-4)) continue;
    if (road((x[p] + x[q]) / 2 - (-dy / long) * OUT, (y[p] + y[q]) / 2 - (dx / long) * OUT) > 0) {
      rim[count++] = p;
      rim[count++] = q;
    }
  }
  rim.length = count;
  return rim;
};

export const stoneShape = (mesh: Mesh, road: Height, { base, top }: Heights): Shape | null => {
  const edges = kerbEdges(mesh, road);
  if (!edges.length) return null;
  const positions = new Float32Array(edges.length * 12),
    uvs = new Float32Array(edges.length * 8),
    index = new Uint32Array(edges.length * 6),
    cos = Math.cos(TURN),
    sin = Math.sin(TURN);
  let v = 0;
  const push = (x: number, y: number, h: number) => {
      positions[v * 3] = x;
      positions[v * 3 + 1] = h;
      positions[v * 3 + 2] = -y;
      uvs[v * 2] = (x * cos + y * sin) / 1.5;
      uvs[v * 2 + 1] = (y * cos - x * sin) / 1.5;
      v++;
    },
    up = (x: number, y: number) => push(x, y, top(x, y) + RAISED),
    down = (x: number, y: number) => push(x, y, base(x, y) - liftRule.under);
  for (let k = 0; k < edges.length; k += 2) {
    const a = edges[k],
      b = edges[k + 1],
      ax = mesh.x[a],
      ay = mesh.y[a],
      bx = mesh.x[b],
      by = mesh.y[b],
      long = Math.hypot(bx - ax, by - ay),
      dx = (-(by - ay) / long) * liftRule.wide,
      dy = ((bx - ax) / long) * liftRule.wide;
    up(ax, ay);
    up(bx, by);
    up(bx + dx, by + dy);
    up(ax + dx, ay + dy);
    down(ax, ay);
    down(bx, by);
    up(bx, by);
    up(ax, ay);
  }
  for (let k = 0; k < index.length; k += 6) {
    const first = (k / 6) * 4;
    index[k] = index[k + 3] = first;
    index[k + 1] = first + 1;
    index[k + 2] = index[k + 4] = first + 2;
    index[k + 5] = first + 3;
  }
  return { positions, uvs, index };
};
