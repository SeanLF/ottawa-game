import * as THREE from "three";

const named = (name: string, seen: boolean): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ name, side: THREE.DoubleSide, transparent: seen, depthWrite: !seen });

export const SKINNED: Record<string, THREE.Material | THREE.Material[]> = {
  fountain_bowl: named("fountain stone", false),
  fountain_water: [named("fountain water", true), named("fountain falls", true)],
};
