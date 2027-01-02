import type { Slim } from "./mesh-simplify.ts";

export interface Mesh {
  x: number[];
  y: number[];
  key: Map<number | string, number>;
  index: number[];
}

export const boundary = ({ x, index }: Mesh): number[] => {
  const first = new Int32Array(x.length).fill(-1),
    next = new Int32Array(index.length),
    end = new Uint32Array(index.length),
    shared = new Uint8Array(index.length);
  const link = (k: number, a: number, b: number) => {
    const low = Math.min(a, b),
      high = Math.max(a, b);
    for (let e = first[low]; e !== -1; e = next[e]) {
      if (end[e] !== high) continue;
      shared[e] = shared[k] = 1;
      return;
    }
    next[k] = first[low];
    first[low] = k;
    end[k] = high;
  };
  for (let k = 0; k < index.length; k += 3) {
    const a = index[k],
      b = index[k + 1],
      c = index[k + 2];
    if (a === b || b === c || c === a) {
      shared.fill(1, k, k + 3);
      continue;
    }
    link(k, a, b);
    link(k + 1, b, c);
    link(k + 2, c, a);
  }
  const rim: number[] = [];
  for (let k = 0; k < index.length; k += 3) {
    const a = index[k],
      b = index[k + 1],
      c = index[k + 2];
    if (!shared[k]) rim.push(a, b, c);
    if (!shared[k + 1]) rim.push(b, c, a);
    if (!shared[k + 2]) rim.push(c, a, b);
  }
  return rim;
};

const radix = 2 ** 26;
export const vertex = (mesh: Mesh, x: number, y: number): number => {
  const a = Math.round(x * 1000),
    b = Math.round(y * 1000),
    key = Math.abs(a) < radix && Math.abs(b) < radix / 2 ? a * radix + b : `${a},${b}`,
    had = mesh.key.get(key);
  if (had !== undefined) return had;
  const id = mesh.x.length;
  mesh.x.push(x);
  mesh.y.push(y);
  mesh.key.set(key, id);
  return id;
};
export const emptyMesh = (): Mesh => ({ x: [], y: [], key: new Map(), index: [] });
export const meshOf = ({ index, positions }: Pick<Slim, "index" | "positions">): Mesh => {
  const mesh = emptyMesh(),
    own = Uint32Array.from({ length: positions.length / 3 }, (_, v) =>
      vertex(mesh, positions[v * 3], -positions[v * 3 + 2]),
    );
  for (let k = 0; k < index.length; k += 3) mesh.index.push(own[index[k]], own[index[k + 1]], own[index[k + 2]]);
  return mesh;
};
