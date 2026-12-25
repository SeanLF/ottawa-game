import type { BufferAttribute, BufferGeometry, InterleavedBuffer } from "three";

type Kept = BufferAttribute | InterleavedBuffer;
function empty(this: Kept): void { this.array = this.array.slice(0, 0); }
/** Lets go of the numbers of a shape as soon as they lie in graphics memory. Only for shapes nobody reads, changes or brings back after dispose(): three.js sends them once and then needs no more than their count. */
export const oneCopy = <G extends BufferGeometry>(g: G): G => {
  const all: Kept[] = Object.values(g.attributes).map((a) => ("data" in a ? a.data as InterleavedBuffer : a as BufferAttribute));
  for (const a of new Set(g.index ? [...all, g.index] : all)) a.onUpload(empty);
  return g;
};
