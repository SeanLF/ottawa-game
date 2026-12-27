import type { Object3D } from "three";

export const guest = (scene: Object3D, group: Object3D, show: () => void): void => {
  scene.add(group);
  group.traverse((o) => o.layers.set(0));
  try {
    show();
  } finally {
    scene.remove(group);
    group.clear();
  }
};
