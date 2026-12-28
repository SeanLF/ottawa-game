import * as THREE from "three";
import { oneCopy } from "../draw/onecopy.ts";
import { packs } from "../houses/pack.ts";
import { skins } from "../houses/skin.ts";
import { formOf, rowOf, structureOf, tiersOf } from "./generic.ts";
import type { Tower } from "./stack.ts";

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
  const m = new THREE.Mesh(oneCopy(g), skins.walls);
  m.frustumCulled = false;
  m.castShadow = true;
  m.receiveShadow = true;
  m.customDepthMaterial = skins.cast;
  return m;
};
