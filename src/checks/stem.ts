import { Matrix4, Vector3 } from "three";
import { io } from "../life/people/gltf-source.ts";

export interface Loop {
  x: number;
  z: number;
  r: number;
  corners: number;
}
type Corner = [x: number, y: number, z: number];
const FINE = 1e5;
const trianglesIn = async (file: string, name: string): Promise<Corner[][]> => {
  const node = (await io.read(file))
      .getRoot()
      .listNodes()
      .find((one) => one.getName() === name),
    [shape] = node?.getMesh()?.listPrimitives() ?? [],
    at = shape?.getAttribute("POSITION"),
    index = shape?.getIndices();
  if (!node || !at || !index) throw new Error(`${file} has no ${name}`);
  const place = new Matrix4().fromArray(node.getWorldMatrix()),
    spot = new Vector3(),
    corner = (k: number): Corner =>
      spot
        .fromArray(at.getElement(index.getScalar(k), []))
        .applyMatrix4(place)
        .toArray();
  return Array.from({ length: index.getCount() / 3 }, (_, k) => [corner(k * 3), corner(k * 3 + 1), corner(k * 3 + 2)]);
};
const keyOf = (one: Corner, two: Corner): string =>
  [one, two]
    .map((p) => p.map((v) => Math.round(v * FINE)).join())
    .sort()
    .join("|");
interface Cut {
  spots: Map<string, [x: number, z: number]>;
  beside: Map<string, string[]>;
}
const cutAt = (triangles: readonly Corner[][], y: number): Cut => {
  const spots: Cut["spots"] = new Map(),
    beside: Cut["beside"] = new Map();
  for (const triangle of triangles) {
    const [one, two] = triangle.flatMap((from, k) => {
      const to = triangle[(k + 1) % 3];
      if (from[1] > y === to[1] > y) return [];
      const t = (y - from[1]) / (to[1] - from[1]),
        key = keyOf(from, to);
      spots.set(key, [from[0] + (to[0] - from[0]) * t, from[2] + (to[2] - from[2]) * t]);
      return [key];
    });
    if (!two) continue;
    beside.set(one, [...(beside.get(one) ?? []), two]);
    beside.set(two, [...(beside.get(two) ?? []), one]);
  }
  return { spots, beside };
};
const joined = (from: string, beside: Cut["beside"]): string[] => {
  const all = new Set([from]);
  for (const key of all) for (const next of beside.get(key) ?? []) all.add(next);
  return [...all];
};
const loopsAt = (triangles: readonly Corner[][], y: number): Loop[] => {
  const { spots, beside } = cutAt(triangles, y),
    loops: Loop[] = [],
    done = new Set<string>();
  for (const from of spots.keys()) {
    if (done.has(from)) continue;
    const keys = joined(from, beside),
      rim = keys.map((key) => spots.get(key)!),
      middle = (c: 0 | 1): number => (Math.min(...rim.map((p) => p[c])) + Math.max(...rim.map((p) => p[c]))) / 2,
      [x, z] = [middle(0), middle(1)];
    for (const key of keys) done.add(key);
    loops.push({ x, z, r: Math.max(...rim.map((p) => Math.hypot(p[0] - x, p[1] - z))), corners: rim.length });
  }
  return loops;
};
export const stemIn = async (file: string, name: string, heights: readonly number[]): Promise<Loop[]> => {
  const triangles = await trianglesIn(file, name);
  let was = { x: 0, z: 0 };
  return heights.map((y) => {
    const [next] = loopsAt(triangles, y)
      .filter(({ corners }) => corners > 2)
      .sort((a, b) => Math.hypot(a.x - was.x, a.z - was.z) - a.r - Math.hypot(b.x - was.x, b.z - was.z) + b.r);
    if (!next) throw new Error(`${name} has no stem at ${y}`);
    was = next;
    return next;
  });
};
