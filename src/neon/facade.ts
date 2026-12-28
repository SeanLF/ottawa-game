import * as THREE from "three";
import { chance } from "../core/chance.ts";
import { packs } from "../houses/pack.ts";
import { skins } from "../houses/skin.ts";
import { type Form, rowOf, structureOf, type Tier } from "./generic.ts";
import { stackOf, type Tower } from "./stack.ts";

const formOf = (tower: Tower): Form => {
  const [x, y, turn, w, d, foot, street, high] = tower;
  return { x, y, turn, w, d, base: foot, height: street + high - foot, seed: chance(x * 0.37, y * 0.61) };
};
const tiersOf = (tower: Tower, form: Form): Tier[] => {
  const all = stackOf(tower)
    .filter((p) => p.w >= 8 && p.d >= 8 && p.h >= 6)
    .map((p): Tier => ({ x: p.x, y: p.y, z: p.z, turn: p.turn, w: p.w, d: p.d, h: p.h, seed: p.seed }))
    .sort((a, b) => a.z - b.z);
  return all.length ? all : [{ ...form, z: form.base, h: form.height, seed: form.seed }];
};
export const facadeOf = (tower: Tower): THREE.Mesh | null => {
  const form = formOf(tower),
    row = rowOf(form.height, Math.min(form.w, form.d), form.seed),
    built = structureOf(form, tiersOf(tower, form), row),
    pack = packs([{ sink: built, home: [form.x, form.base, form.y] }])[0]?.solid;
  if (!pack) return null;
  const g = new THREE.BufferGeometry();
  for (const { name, list, width, share } of pack.parts)
    g.setAttribute(name, new THREE.BufferAttribute(list, width, share));
  g.setIndex(new THREE.BufferAttribute(pack.index, 1));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, skins.walls);
  m.frustumCulled = false;
  m.customDepthMaterial = skins.cast;
  return m;
};
