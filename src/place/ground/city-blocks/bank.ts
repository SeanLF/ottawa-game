import * as THREE from "three";
import bank from "./bank.json" with { type: "json" };
import { sourced } from "./data-coverage.ts";

const SIDES = [
  { di: 0, dj: -1, at: (n: number, k: number) => n - 1 - k },
  { di: 1, dj: 0, at: (n: number, k: number) => (n - 1 - k) * n + n - 1 },
  { di: 0, dj: 1, at: (n: number, k: number) => (n - 1) * n + k },
  { di: -1, dj: 0, at: (n: number, k: number) => k * n },
] as const;
export const openSides = (i: number, j: number) => SIDES.filter(({ di, dj }) => !sourced(i + di, j + dj));
const near = (at: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, a: number, b: number, axis: "x" | "z") =>
  Math.abs(axis === "x" ? at.getX(a) - at.getX(b) : at.getZ(a) - at.getZ(b)) < 0.01;
export const bankOf = (land: THREE.BufferGeometry, n: number, i: number, j: number): THREE.BufferGeometry | null => {
  const sides = openSides(i, j);
  if (!sides.length) return null;
  const from = sides.flatMap(({ at }) => Array.from({ length: n }, (_, k) => [at(n, k), at(n, k)]).flat()),
    out = new THREE.BufferGeometry();
  for (const [name, had] of Object.entries(land.attributes)) {
    const list = new Float32Array(from.length * had.itemSize);
    from.forEach((v, k) => {
      for (let c = 0; c < had.itemSize; c += 1) list[k * had.itemSize + c] = had.getComponent(v, c);
    });
    out.setAttribute(name, new THREE.BufferAttribute(list, had.itemSize));
  }
  const { position } = out.attributes,
    index: number[] = [];
  sides.forEach(({ di, dj }, s) => {
    for (let k = 0; k < n; k += 1) {
      const top = (s * n + k) * 2,
        foot = top + 1;
      position.setXYZ(
        foot,
        position.getX(foot) + di * bank.out,
        position.getY(foot) - bank.down,
        position.getZ(foot) - dj * bank.out,
      );
      if (k) index.push(top - 2, top, foot, top - 2, foot, foot - 2);
    }
  });
  sides.forEach((_, s) => {
    const next = (s + 1) % sides.length,
      end = (s * n + n - 1) * 2,
      start = next * n * 2;
    if (["x", "z"].every((axis) => near(position, end, start, axis as "x" | "z"))) index.push(end, start + 1, end + 1);
  });
  out.setIndex(index);
  out.computeBoundingSphere();
  return out;
};
