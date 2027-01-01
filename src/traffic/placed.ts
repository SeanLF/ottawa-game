import * as THREE from "three";

export const placed = <N extends string>(
  scene: THREE.Group,
  wanted: readonly (readonly [name: N, size: number])[],
): { source: THREE.BufferGeometry; out: THREE.BufferGeometry } => {
  let source = new THREE.BufferGeometry(),
    at = new THREE.Matrix4();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      source = o.geometry;
      at = o.matrixWorld;
    }
  });
  const out = new THREE.BufferGeometry(),
    count = source.getAttribute("position").count;
  for (const [name, size] of wanted) {
    const a = source.getAttribute(name),
      data = new Float32Array(count * size);
    for (let k = 0; k < count; k += 1) for (let q = 0; q < size; q += 1) data[k * size + q] = a.getComponent(k, q);
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  out.setIndex(source.getIndex()).applyMatrix4(at);
  return { source, out };
};
