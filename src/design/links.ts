import * as THREE from "three";
import { gather, type Held } from "../draw/batch";
import { bar, beam, finish, house, quad, shell, wallDepth, wallMaterial } from "../buildings/buildings";
import { clear, glow } from "./glass";
import type { Link } from "./roofplan";
import { skywalk } from "../bridge/skywalk.ts";

const KEYS: ReadonlySet<string> = new Set(["wall", "beam", "clearpane", "lampglass"]),
  CLEAR = clear(),
  GLOW = glow();
const piece = (list: number[], material: THREE.Material, tint?: [number, number, number]): THREE.Mesh | null => {
  if (!list.length) return null;
  const at: number[] = [];
  for (let k = 0; k < list.length; k += 3) at.push(list[k], list[k + 2], -list[k + 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  if (tint) {
    const color: number[] = [];
    for (let k = 0; k < at.length; k += 3) color.push(tint[0], tint[1], tint[2]);
    g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = !material.transparent;
  return m;
};
const fitted = (group: THREE.Group, row: Link): boolean => {
  const made = skywalk(row);
  if (!made) return false;
  const parts: [number[], THREE.Material, [number, number, number]?][] = [
    [made.roles.slab, beam],
    [made.roles.steel, beam],
    [made.roles.clear, CLEAR],
    [made.roles.light, GLOW, [1, 0.86, 0.62]],
  ];
  for (const [list, material, tint] of parts) {
    const m = piece(list, material, tint);
    if (m) group.add(m);
  }
  return true;
};
export const links = (scene: THREE.Scene, list: Link[], born: number): Held[] => {
  const skin = shell(),
    wood = shell(),
    group = new THREE.Group();
  for (const row of list) {
    const { ax, ay, bx, by, wide, base, from, to, seed } = row;
    if (fitted(group, row)) continue;
    const long = Math.hypot(bx - ax, by - ay),
      dx = (bx - ax) / long,
      dy = (by - ay) / long,
      x = (ax + bx) / 2,
      y = (ay + by) / 2,
      who = [seed, 2, born, 0],
      mid = [x, y];
    house(skin, { x, y, base: base + from, ax: dx, ay: dy, long, deep: wide, tall: to - from, seed, born });
    for (const s of [-0.42, 0.42]) {
      let last: number[] | null = null;
      for (let q = 0; q <= 10; q += 1) {
        const u = (q / 10 - 0.5) * long,
          z = base + from - 0.35 - 2.6 * Math.abs(q / 5 - 1) ** 2.4,
          now = [x + dx * u - dy * s * wide, z, -(y + dy * u + dx * s * wide)];
        if (last) bar(wood, last, now, 0.36, 0.5, who, mid);
        last = now;
      }
    }
    const at = (u: number, v: number) => [x + dx * u - dy * v, base + from - 0.05, -(y + dy * u + dx * v)];
    quad(
      wood,
      [at(-long / 2, -wide / 2), at(long / 2, -wide / 2), at(long / 2, wide / 2), at(-long / 2, wide / 2)],
      [
        [0, long, 0, 0],
        [long, long, 0, 0],
        [long, long, 0, 0],
        [0, long, 0, 0],
      ],
      who,
      mid,
      [0, -1, 0],
    );
  }
  finish(group, skin, wallMaterial, wallDepth);
  finish(group, wood, beam, wallDepth);
  return gather(scene, group, KEYS);
};
