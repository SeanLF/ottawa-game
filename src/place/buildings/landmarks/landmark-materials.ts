import * as THREE from "three";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";

export const solid = (): THREE.MeshStandardMaterial =>
  named("partsolid", new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }));

export const glassy = (): THREE.MeshStandardMaterial =>
  named(
    "partglass",
    new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      roughness: 0.4,
      transparent: true,
      depthWrite: false,
      vertexColors: true,
    }),
  );
