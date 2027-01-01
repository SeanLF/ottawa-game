import type { Slim } from "./slim.ts";

export interface Mesh {
  x: number[];
  y: number[];
  key: Map<string, number>;
  index: number[];
  edges: Map<string, { a: number; b: number; count: number; other: number }>;
}

export const addTri = (mesh: Mesh, a: number, b: number, c: number): void => {
  mesh.index.push(a, b, c);
  if (a === b || b === c || c === a) return;
  for (const [u, v, w] of [
    [a, b, c],
    [b, c, a],
    [c, a, b],
  ]) {
    const key = u < v ? `${u},${v}` : `${v},${u}`,
      had = mesh.edges.get(key);
    if (had) had.count += 1;
    else mesh.edges.set(key, { a: u, b: v, count: 1, other: w });
  }
};

export const vertex = (mesh: Mesh, x: number, y: number): number => {
  const key = `${Math.round(x * 1000)},${Math.round(y * 1000)}`,
    had = mesh.key.get(key);
  if (had !== undefined) return had;
  const id = mesh.x.length;
  mesh.x.push(x);
  mesh.y.push(y);
  mesh.key.set(key, id);
  return id;
};
export const emptyMesh = (): Mesh => ({ x: [], y: [], key: new Map(), index: [], edges: new Map() });
export const meshOf = ({ index, positions }: Pick<Slim, "index" | "positions">): Mesh => {
  const mesh = emptyMesh(),
    own = Array.from({ length: positions.length / 3 }, (_, v) => vertex(mesh, positions[v * 3], -positions[v * 3 + 2]));
  for (let k = 0; k < index.length; k += 3) addTri(mesh, own[index[k]], own[index[k + 1]], own[index[k + 2]]);
  return mesh;
};
