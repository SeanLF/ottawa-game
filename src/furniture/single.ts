import * as THREE from "three";
import type { Kind } from "../design/item-kind.ts";
import { grouped } from "./parts.ts";
import { standing } from "./pieces.ts";

export const single = (
  kinds: readonly Kind[],
  index: number,
  loose: (shape: string, tone: Float32Array) => THREE.InstancedMesh | null,
): THREE.Object3D => {
  const group = new THREE.Group(),
    { parts } = standing(kinds, [[index, 0, 0, 0, 0, null, 1]]);
  for (const g of grouped(parts, () => 0))
    for (let k = 0; k < g.count; k += 1) {
      const mesh = loose(g.shape, g.tones.slice(k * 4, k * 4 + 4));
      if (!mesh) continue;
      mesh.removeFromParent();
      mesh.setMatrixAt(0, new THREE.Matrix4().fromArray(g.places, k * 16));
      mesh.instanceMatrix.needsUpdate = true;
      group.add(mesh);
    }
  return group;
};
