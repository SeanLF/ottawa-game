import type * as THREE from "three";

export const copiesOf = (geometry: THREE.BufferGeometry): number => {
  const { isInstancedBufferGeometry, instanceCount } = geometry as THREE.InstancedBufferGeometry;
  if (!isInstancedBufferGeometry || Number.isFinite(instanceCount)) return instanceCount;
  const each = Object.values(geometry.attributes).flatMap((a) => {
    const from = "data" in a ? a.data : a,
      { meshPerAttribute = 1 } = from as THREE.InstancedBufferAttribute;
    return "isInstancedBufferAttribute" in from || "isInstancedInterleavedBuffer" in from
      ? [from.count * meshPerAttribute]
      : [];
  });
  return each.length ? Math.min(...each) : 1;
};
export const counted = (geometry: THREE.BufferGeometry, draw: () => void): void => {
  const own = geometry as THREE.InstancedBufferGeometry,
    copies = copiesOf(geometry);
  if (!own.isInstancedBufferGeometry || copies === own.instanceCount) {
    draw();
    return;
  }
  if (!copies) return;
  const was = own.instanceCount;
  own.instanceCount = copies;
  try {
    draw();
  } finally {
    own.instanceCount = was;
  }
};
