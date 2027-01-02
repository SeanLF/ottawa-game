import * as THREE from "three";
import type { Work } from "./incremental-loading.ts";

export const lasting = new WeakSet<object>();
interface Gone {
  dispose: () => void;
}
const lets = (one: Gone): void => {
  if (!lasting.has(one)) one.dispose();
};
export const taken = (homes: readonly THREE.Object3D[]): THREE.Object3D[] => {
  const own = homes.flatMap((home) => [...home.children]);
  for (const home of homes) home.clear();
  return own;
};
const meshes = (all: readonly THREE.Object3D[]): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  for (const one of all)
    one.traverse((o) => {
      if (o instanceof THREE.Mesh) out.push(o);
    });
  return out;
};
export const release = function* (
  own: readonly THREE.Object3D[],
  worn: Iterable<THREE.Material>,
  others: Iterable<Gone>,
): Work {
  for (const o of meshes(own)) {
    if (o instanceof THREE.InstancedMesh) o.dispose();
    lets(o.geometry as THREE.BufferGeometry);
    yield "more";
  }
  for (const m of worn) {
    for (const t of Object.values(m)) if (t instanceof THREE.Texture) lets(t);
    lets(m);
    yield "more";
  }
  for (const one of others) {
    lets(one);
    yield "more";
  }
};
