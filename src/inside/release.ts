import * as THREE from "three";

export const lasting = new WeakSet<object>();
interface Gone {
  dispose: () => void;
}
const lets = (one: Gone): void => {
  if (!lasting.has(one)) one.dispose();
};
export const release = (homes: readonly THREE.Object3D[], worn: Iterable<THREE.Material>): void => {
  for (const home of homes) {
    home.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o instanceof THREE.InstancedMesh) o.dispose();
      lets(o.geometry as THREE.BufferGeometry);
    });
    home.clear();
  }
  for (const m of worn) {
    for (const t of Object.values(m)) if (t instanceof THREE.Texture) lets(t);
    lets(m);
  }
};
export const leaveOnly = (scene: THREE.Scene, stays: ReadonlySet<THREE.Object3D>): void => {
  for (const o of [...scene.children]) {
    if (stays.has(o)) continue;
    o.traverse((one) => {
      if (one instanceof THREE.InstancedMesh) one.dispose();
    });
    scene.remove(o);
  }
};
