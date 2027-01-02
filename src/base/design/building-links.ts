import * as THREE from "three";
import {
  bar,
  beam,
  finish,
  house,
  quad,
  shell,
  wallDepth,
  wallMaterial,
} from "../../place/buildings/building-models/wall-materials.ts";
import { gather, type Held } from "../drawing/batch.ts";
import type { Link } from "./roof-planner.ts";

const KEYS: ReadonlySet<string> = new Set(["wall", "beam"]);
export const links = (scene: THREE.Scene, list: Link[], born: number): Held[] => {
  const skin = shell(),
    wood = shell(),
    group = new THREE.Group();
  for (const { ax, ay, bx, by, wide, base, from, to, seed } of list) {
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
