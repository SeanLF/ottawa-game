import * as THREE from "three";
import type { Kind } from "../../../base/design/item-kind.ts";
import { FLARE, grouped, POOL } from "./part-layout.ts";
import { standing } from "./random-picks.ts";

export const single = (
  kinds: readonly Kind[],
  index: number,
  loose: (shape: string, tone: Float32Array, word?: string) => THREE.InstancedMesh | null,
  words: readonly string[] = [],
): THREE.Object3D => {
  const kind = kinds[index],
    extra =
      kind.name === "blade_high" || kind.name === "blade_low"
        ? kinds.findIndex((one) => one.name === "street_post")
        : -1,
    own = standing(kinds, [[index, 0, 0, 0, 0, null, 1, ...words]]),
    parts = extra >= 0 ? [...own.parts, ...standing(kinds, [[extra, 0, 0, 0, 0, null, 1]]).parts] : own.parts,
    group = new THREE.Group();
  for (const g of grouped(
    parts.filter((p) => p.shape !== POOL && p.shape !== FLARE),
    () => 0,
  ))
    for (let k = 0; k < g.count; k += 1) {
      const mesh = loose(g.shape, g.tones.slice(k * 4, k * 4 + 4), g.words?.[k]);
      if (!mesh) continue;
      mesh.removeFromParent();
      mesh.setMatrixAt(0, new THREE.Matrix4().fromArray(g.places, k * 16));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  return group;
};
