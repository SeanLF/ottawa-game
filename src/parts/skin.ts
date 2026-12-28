import * as THREE from "three";

export const solid = (): THREE.MeshStandardMaterial => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
  m.name = "partsolid";
  return m;
};

export const glassy = (): THREE.MeshStandardMaterial => {
  const m = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.4,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
  });
  m.name = "partglass";
  return m;
};
