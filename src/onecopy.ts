import type { BufferAttribute, BufferGeometry, CanvasTexture, InterleavedBuffer } from "three";

/** Gives the memory of a buffer back at once. Without it a worker keeps every picture it ever read until its own collection, which nobody can ask for from outside. */
export const free = ({ buffer }: { buffer: ArrayBuffer }): void => {
  if (!buffer.detached) buffer.transfer(0);
};
type Kept = BufferAttribute | InterleavedBuffer;
function empty(this: Kept): void {
  this.array = this.array.slice(0, 0);
}
/** Lets go of the numbers of a shape as soon as they lie in graphics memory. Only for shapes nobody reads, changes or brings back after dispose(): three.js sends them once and then needs no more than their count. */
export const oneCopy = <G extends BufferGeometry>(g: G): G => {
  if (!g.boundingSphere && g.attributes.position) g.computeBoundingSphere();
  const all: Kept[] = Object.values(g.attributes).map((a) =>
    "data" in a ? (a.data as InterleavedBuffer) : (a as BufferAttribute),
  );
  for (const a of new Set(g.index ? [...all, g.index] : all)) a.onUpload(empty);
  return g;
};
/** Lets go of a drawing as soon as it lies in graphics memory. Only for a canvas that is drawn once and never sent again. */
export const oneDrawing = <T extends CanvasTexture<HTMLCanvasElement | OffscreenCanvas>>(t: T): T => {
  t.onUpdate = () => {
    t.image.width = t.image.height = 0;
    t.onUpdate = null;
  };
  return t;
};
