import type { Object3D } from "three";
import { shown } from "../../base/drawing/shader-nodes/moving-objects.ts";

export const guest = (scene: Object3D, group: Object3D, show: () => void): void => {
  scene.add(group);
  group.traverse((o) => shown(o));
  try {
    show();
  } finally {
    scene.remove(group);
    group.clear();
  }
};
