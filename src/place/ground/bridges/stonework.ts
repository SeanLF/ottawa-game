import * as THREE from "three";
import { oneCopy } from "../../../base/drawing/free-after-upload.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";

type Spot = [x: number, y: number, z: number];
export const BELLY = 1.25;
export const heap = () => ({ at: [] as number[], look: [] as number[], up: [] as number[], index: [] as number[] });
export type Heap = ReturnType<typeof heap>;
export const face = (h: Heap, p: Spot[], look: [along: number, high: number][], kind: number, wet: number) => {
  const [a, b, c] = p,
    u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
    n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
    l = Math.hypot(...n) || 1,
    o = h.at.length / 3;
  p.forEach(([x, y, z], k) => {
    h.at.push(x, z, -y);
    h.up.push(n[0] / l, n[2] / l, -n[1] / l);
    h.look.push(look[k][0], look[k][1], kind, wet);
  });
  for (let k = 2; k < p.length; k += 1) h.index.push(o, o + k - 1, o + k);
};
export const block = (h: Heap, from: Spot, to: Spot, thick: number, tall: number, kind: number, wet: number) => {
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    l = Math.hypot(dx, dy) || 1,
    nx = ((-dy / l) * thick) / 2,
    ny = ((dx / l) * thick) / 2,
    low = (p: Spot, s: number): Spot => [p[0] + nx * s, p[1] + ny * s, p[2]],
    top = (p: Spot, s: number): Spot => [p[0] + nx * s, p[1] + ny * s, p[2] + tall];
  for (const s of [-1, 1])
    face(
      h,
      [low(from, s), low(to, s), top(to, s), top(from, s)],
      [
        [0, from[2]],
        [l, to[2]],
        [l, to[2] + tall],
        [0, from[2] + tall],
      ],
      kind,
      wet,
    );
  face(
    h,
    [top(from, -1), top(to, -1), top(to, 1), top(from, 1)],
    [
      [0, 0],
      [l, 0],
      [l, thick],
      [0, thick],
    ],
    kind,
    wet,
  );
  for (const e of [from, to])
    face(
      h,
      [low(e, -1), low(e, 1), top(e, 1), top(e, -1)],
      [
        [0, e[2]],
        [thick, e[2]],
        [thick, e[2] + tall],
        [0, e[2] + tall],
      ],
      kind,
      wet,
    );
};
const material = named("masonry", new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }));
export const raise = (h: Heap) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(h.at, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(h.up, 3));
  g.setAttribute("look", new THREE.Float32BufferAttribute(h.look, 4));
  g.setIndex(h.index);
  const m = new THREE.Mesh(oneCopy(g), material);
  m.castShadow = m.receiveShadow = true;
  return m;
};
export const sheet = (
  at: ArrayLike<number>,
  index: ArrayLike<number>,
  size: number,
  name: string,
  paint: THREE.Material,
) => {
  const n = at.length / size,
    place = new Float32Array(n * 3),
    up = new Float32Array(n * 3),
    rest = new Float32Array(n);
  for (let k = 0; k < n; k += 1) {
    place.set([at[k * size], at[k * size + 2], -at[k * size + 1]], k * 3);
    up[k * 3 + 1] = 1;
    rest[k] = size > 3 ? at[k * size + 3] : 0;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(place, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(up, 3));
  g.setAttribute(name, new THREE.BufferAttribute(rest, 1));
  g.setIndex(Array.from(index));
  const m = new THREE.Mesh(oneCopy(g), paint);
  m.receiveShadow = true;
  return m;
};
