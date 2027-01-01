import * as THREE from "three";
import type { Work } from "./ready.ts";

export const lasting = new WeakSet<object>();
interface Gone {
  dispose: () => void;
}
const lets = (one: Gone): void => {
  if (!lasting.has(one)) one.dispose();
};
export const taken = (
  scene: THREE.Scene,
  stays: ReadonlySet<THREE.Object3D>,
  homes: readonly THREE.Object3D[],
): { own: THREE.Object3D[]; guests: THREE.Object3D[] } => {
  const own = homes.flatMap((home) => [...home.children]),
    guests = scene.children.filter((o) => !stays.has(o));
  for (const home of homes) home.clear();
  for (const o of guests) scene.remove(o);
  return { own, guests };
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
  { own, guests }: ReturnType<typeof taken>,
  worn: Iterable<THREE.Material>,
  others: Iterable<Gone>,
): Work {
  for (const o of meshes(guests)) if (o instanceof THREE.InstancedMesh) o.dispose();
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
