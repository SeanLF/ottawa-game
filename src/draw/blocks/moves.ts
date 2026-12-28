import type * as THREE from "three";

export const MOVING = 4;
const all = new Set<THREE.Object3D>();
export const moves = <O extends THREE.Object3D>(o: O): O => {
  o.castShadow = true;
  o.layers.enable(MOVING);
  all.add(o);
  return o;
};
export const shown = (o: THREE.Object3D): void => {
  o.layers.set(0);
  if (all.has(o)) o.layers.enable(MOVING);
};
export const without = (work: () => void): void => {
  for (const o of all) o.castShadow = false;
  try {
    work();
  } finally {
    for (const o of all) o.castShadow = true;
  }
};
