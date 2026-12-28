import * as THREE from "three";
import { named } from "../draw/blocks/named.ts";
import type { Block } from "../city/block";
import { CELL, mesh } from "../core/core";

export const wallMaterial = named("wall", new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }));
export const wallDepth = new THREE.MeshDepthMaterial({
  depthPacking: THREE.RGBADepthPacking,
  side: THREE.DoubleSide,
});
wallDepth.name = "wallDepth";
export interface Beside {
  photos: { value: THREE.Texture[] };
  have: { value: number[] };
}
export const roofOf = (
  { i, j, air, haveAir }: Pick<Block, "i" | "j" | "air" | "haveAir">,
  { photos, have }: Beside,
) => {
  const m = named("roofAir2", new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95 }));
  m.userData.told = {
    air,
    haveAir,
    beside: photos,
    haveBeside: have,
    corner: { value: new THREE.Vector2(i * CELL, j * CELL) },
  };
  return m;
};
export const beam = named("beam", new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75 }));
export interface Shell {
  at: number[];
  how: number[];
  who: number[];
  mid: number[];
  normal: number[];
  index: number[];
}
interface House {
  x: number;
  y: number;
  base: number;
  ax: number;
  ay: number;
  long: number;
  deep: number;
  tall: number;
  seed: number;
  born: number;
}
export const shell = (): Shell => ({ at: [], how: [], who: [], mid: [], normal: [], index: [] });
export const quad = (g: Shell, p: number[][], how: number[][], who: number[], mid: number[], n: number[]) => {
  const o = g.at.length / 3;
  for (let k = 0; k < 4; k += 1) {
    g.at.push(...p[k]);
    g.how.push(...how[k]);
    g.who.push(...who);
    g.mid.push(...mid);
    g.normal.push(...n);
  }
  g.index.push(o, o + 1, o + 2, o, o + 2, o + 3);
};
export const house = (skin: Shell, { x, y, base, ax, ay, long, deep, tall, seed, born }: House) => {
  const who = [seed, 2, born, 0],
    mid = [x, y],
    at = (u: number, v: number) => [x + ax * u - ay * v, y + ay * u + ax * v],
    L = long / 2,
    D = deep / 2;
  for (const [u0, v0, u1, v1] of [
    [-L, -D, L, -D],
    [L, -D, L, D],
    [L, D, -L, D],
    [-L, D, -L, -D],
  ]) {
    const a = at(u0, v0),
      b = at(u1, v1),
      w = Math.hypot(u1 - u0, v1 - v0);
    quad(
      skin,
      [
        [a[0], base, -a[1]],
        [b[0], base, -b[1]],
        [b[0], base, -b[1]],
        [a[0], base, -a[1]],
      ],
      [
        [0, w, tall, 0],
        [w, w, tall, 0],
        [w, w, tall, tall],
        [0, w, tall, tall],
      ],
      who,
      mid,
      [(b[1] - a[1]) / w, 0, (b[0] - a[0]) / w],
    );
  }
};
export const finish = (group: THREE.Group, g: Shell, material: THREE.Material, depth: THREE.Material) => {
  if (!g.index.length) return;
  const m = mesh(
    g.at,
    g.index,
    { how: [g.how, 4], who: [g.who, 4], mid: [g.mid, 2], foot: [g.mid.map(() => 0), 2], normal: [g.normal, 3] },
    material,
    depth,
    true,
  );
  if (m.geometry.boundingSphere) m.geometry.boundingSphere.radius += 20;
  group.add(m);
};
export const bar = (g: Shell, a: number[], b: number[], w: number, t: number, who: number[], mid: number[]) => {
  const A = new THREE.Vector3().fromArray(a),
    B = new THREE.Vector3().fromArray(b),
    d = B.clone().sub(A),
    side = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(w / 2),
    up = new THREE.Vector3()
      .crossVectors(side, d)
      .normalize()
      .multiplyScalar((t / 2) * (new THREE.Vector3().crossVectors(side, d).y < 0 ? -1 : 1)),
    len = d.length();
  if (side.lengthSq() < 1e-6) {
    side.set(w / 2, 0, 0);
    up.set(0, 0, t / 2);
  }
  const c = (P: THREE.Vector3, s: number, u: number) => {
    const q = P.clone().addScaledVector(side, s).addScaledVector(up, u);
    return [q.x, q.y, q.z];
  };
  for (const [s0, u0, s1, u1] of [
    [-1, 1, 1, 1],
    [1, 1, 1, -1],
    [1, -1, -1, -1],
    [-1, -1, -1, 1],
  ]) {
    const n = side
      .clone()
      .normalize()
      .multiplyScalar(s0 + s1)
      .add(
        up
          .clone()
          .normalize()
          .multiplyScalar(u0 + u1),
      )
      .normalize();
    quad(
      g,
      [c(A, s0, u0), c(B, s0, u0), c(B, s1, u1), c(A, s1, u1)],
      [
        [0, len, 0, 0],
        [len, len, 0, 0],
        [len, len, 0, -0.3],
        [0, len, 0, -0.3],
      ],
      who,
      mid,
      n.toArray(),
    );
  }
};
