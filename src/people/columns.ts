import * as THREE from "three";

const FOLDED = { joints: "garb", shares: "puff" } as const,
  MARKS: readonly string[] = Object.values(FOLDED),
  TOGETHER = ["joints", "shares", "kind"];
const packed = (from: THREE.BufferGeometry): THREE.BufferGeometry => {
  const to = new THREE.BufferGeometry().setIndex(from.getIndex()),
    names = TOGETHER.filter((name) => from.hasAttribute(name)),
    stride = names.reduce((sum, name) => sum + from.getAttribute(name).itemSize, 0),
    { count } = from.getAttribute("position"),
    data = new THREE.InterleavedBuffer(new Float32Array(count * stride), stride);
  for (const [name, field] of Object.entries(from.attributes)) if (!MARKS.includes(name)) to.setAttribute(name, field);
  let offset = 0;
  for (const name of names) {
    const source = from.getAttribute(name),
      field = new THREE.InterleavedBufferAttribute(data, source.itemSize, offset),
      mark = name in FOLDED ? from.attributes[FOLDED[name as keyof typeof FOLDED]] : undefined;
    for (let j = 0; j < count; j += 1) {
      for (let k = 0; k < source.itemSize; k += 1) field.setComponent(j, k, source.getComponent(j, k));
      if (mark) field.setW(j, mark.getX(j));
    }
    to.setAttribute(name, field);
    offset += source.itemSize;
  }
  return to;
};
const all = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
export const share = (to: THREE.BufferGeometry, from: THREE.BufferGeometry): THREE.BufferGeometry => {
  const one = all.get(from) ?? packed(from);
  all.set(from, one);
  for (const [name, a] of Object.entries(one.attributes)) to.setAttribute(name, a);
  return to.setIndex(one.getIndex());
};
