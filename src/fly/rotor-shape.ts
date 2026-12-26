import * as THREE from "three";
/** Original CC0 geometry. Same mesh at both distances: comfortably below the 4k far budget. */
export const rotorShape = (colour: string) => {
  const whole = new THREE.Group(), paint = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.6 }), dark = new THREE.MeshStandardMaterial({ color: "#263747", roughness: 0.35 });
  const part = (shape: THREE.BufferGeometry, at: readonly [number, number, number], material = paint) => { const m = new THREE.Mesh(shape, material); m.position.set(...at); whole.add(m); return m; };
  part(new THREE.SphereGeometry(1, 12, 8).scale(2.6, 1.3, 1.25), [0, 1.9, 0]);
  part(new THREE.SphereGeometry(1, 12, 8).scale(1.3, 0.95, 1.16), [1.6, 2.1, 0], dark);
  part(new THREE.ConeGeometry(0.6, 5.8, 8).rotateZ(Math.PI / 2), [-4.4, 2, 0]);
  part(new THREE.BoxGeometry(1.1, 2, 0.15), [-6.6, 2.6, 0]);
  for (const side of [-1, 1]) { part(new THREE.BoxGeometry(4.5, 0.15, 0.16), [0, 0.25, side * 1.5], dark); for (const x of [-1, 1]) part(new THREE.CylinderGeometry(0.08, 0.08, 1.1, 6), [x, 0.8, side * 1.2], dark); }
  part(new THREE.CylinderGeometry(0.14, 0.14, 1.1, 8), [0, 3.2, 0], dark);
  const blades = part(new THREE.BoxGeometry(11, 0.08, 0.25), [0, 3.7, 0], dark), tail = part(new THREE.BoxGeometry(0.08, 2.1, 0.17), [-6.6, 2.6, 0.3], dark);
  return { whole, spin: (dt: number) => { blades.rotation.y += dt * 35; tail.rotation.z += dt * 50; } };
};
