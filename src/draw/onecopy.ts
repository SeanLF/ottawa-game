import type { BufferAttribute, BufferGeometry, CanvasTexture, InterleavedBuffer } from "three";
import { shortNormals } from "./normals.ts";

export const free = ({ buffer }: { buffer: ArrayBuffer }): void => {
  if (!buffer.detached) buffer.transfer(0);
};
type Kept = BufferAttribute | InterleavedBuffer;
function empty(this: Kept): void {
  this.array = this.array.slice(0, 0);
}
export const oneCopy = <G extends BufferGeometry>(g: G): G => {
  if (!g.boundingSphere && g.attributes.position) g.computeBoundingSphere();
  shortNormals(g);
  const all: Kept[] = Object.values(g.attributes).map((a) =>
    "data" in a ? (a.data as InterleavedBuffer) : (a as BufferAttribute),
  );
  for (const a of new Set(g.index ? [...all, g.index] : all)) a.onUpload(empty);
  return g;
};
export const oneDrawing = <T extends CanvasTexture<HTMLCanvasElement | OffscreenCanvas>>(t: T): T => {
  t.onUpdate = () => {
    t.image.width = t.image.height = 0;
    t.onUpdate = null;
  };
  return t;
};
