import * as THREE from "three";

const markOf = (from: THREE.BufferGeometry, name: string, marks: boolean, hasKind: boolean) => {
  if (name !== "joints" && name !== "shares") return null;
  if (marks) return name === "joints" ? "garb" : "puff";
  return hasKind ? "kind" : null;
};
const putField = (
  io: { from: THREE.BufferGeometry; to: THREE.BufferGeometry; data: THREE.InterleavedBuffer },
  name: string,
  offset: number,
  mark: string | null,
) => {
  const source = io.from.getAttribute(name),
    field = new THREE.InterleavedBufferAttribute(io.data, source.itemSize, offset),
    aside = mark === "kind" && name === "shares" ? 1 : 0;
  for (let j = 0; j < source.count; j += 1) {
    for (let k = 0; k < source.itemSize; k += 1) field.setComponent(j, k, source.getComponent(j, k));
    if (mark) field.setW(j, io.from.getAttribute(mark).getComponent(j, aside));
  }
  io.to.setAttribute(name, field);
  return offset + source.itemSize;
};
const packed = (from: THREE.BufferGeometry): THREE.BufferGeometry => {
  const to = new THREE.BufferGeometry().setIndex(from.getIndex()),
    hasKind = from.hasAttribute("kind"),
    marks = from.hasAttribute("garb") || from.hasAttribute("puff"),
    drop = new Set<string>(marks ? ["garb", "puff"] : hasKind ? ["kind"] : []),
    names = ["joints", "shares", "kind"].filter((name) => from.hasAttribute(name) && !drop.has(name)),
    stride = names.reduce((sum, name) => sum + from.getAttribute(name).itemSize, 0),
    { count } = from.getAttribute("position"),
    data = new THREE.InterleavedBuffer(new Float32Array(count * stride), stride);
  for (const [name, field] of Object.entries(from.attributes)) if (!drop.has(name)) to.setAttribute(name, field);
  const io = { from, to, data };
  names.reduce((offset, name) => putField(io, name, offset, markOf(from, name, marks, hasKind)), 0);
  return to;
};
const all = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
export const share = (to: THREE.BufferGeometry, from: THREE.BufferGeometry): THREE.BufferGeometry => {
  const one = all.get(from) ?? packed(from);
  all.set(from, one);
  for (const [name, a] of Object.entries(one.attributes)) to.setAttribute(name, a);
  return to.setIndex(one.getIndex());
};
