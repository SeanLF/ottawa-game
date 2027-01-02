import * as THREE from "three";
import { family, type Variant } from "../../../base/contracts/material-looks.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";

const skin = (part: Variant<"fountain">, seen: boolean): THREE.MeshStandardMaterial =>
  named(
    family("fountain", part),
    new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      transparent: seen,
      depthWrite: !seen,
    }),
  );

export const SKINNED: Record<string, THREE.Material | THREE.Material[]> = {
  fountain_bowl: skin("stone", false),
  fountain_water: [skin("water", true), skin("falls", true)],
};
