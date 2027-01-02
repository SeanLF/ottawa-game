import * as THREE from "three";

export const carvingGeometry = (o: THREE.Mesh): THREE.BufferGeometry => {
  const { geometry: from, matrixWorld } = o,
    n = from.attributes.position.count,
    g = new THREE.BufferGeometry(),
    v = new THREE.Vector3(),
    turn = new THREE.Matrix3().getNormalMatrix(matrixWorld),
    at = new Float32Array(n * 3),
    up = new Float32Array(n * 3),
    deep = new Float32Array(n);
  for (let k = 0; k < n; k += 1) {
    v.fromBufferAttribute(from.attributes.position, k)
      .applyMatrix4(matrixWorld)
      .toArray(at, k * 3);
    v.fromBufferAttribute(from.attributes.normal, k)
      .applyMatrix3(turn)
      .normalize()
      .toArray(up, k * 3);
    deep[k] = from.attributes._deep?.getX(k) ?? 1;
  }
  return g
    .setAttribute("position", new THREE.BufferAttribute(at, 3))
    .setAttribute("normal", new THREE.BufferAttribute(up, 3))
    .setAttribute("_deep", new THREE.BufferAttribute(deep, 1))
    .setIndex(from.index);
};
