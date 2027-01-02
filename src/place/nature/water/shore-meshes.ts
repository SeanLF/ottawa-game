import * as THREE from "three";
import { type Held, hold } from "../../../base/drawing/batch.ts";
import { oneCopy } from "../../../base/drawing/free-after-upload.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";
import type { Heap } from "./extruded-banks.ts";

const material = named("shore", new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }));

export const built = (h: Heap) => {
  const g = new THREE.BufferGeometry();
  for (const [name, list, n] of [
    ["position", h.at, 3],
    ["normal", h.up, 3],
    ["look", h.look, 4],
    ["tell", h.tell, 2],
  ] as const)
    g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
  g.setIndex(h.index);
  const m = new THREE.Mesh(oneCopy(g), material);
  m.castShadow = m.receiveShadow = true;
  return m;
};

export const placed = (scene: THREE.Scene, h: Heap): Held => {
  const m = built(h),
    held = hold(scene, m);
  m.geometry.dispose();
  return held;
};
