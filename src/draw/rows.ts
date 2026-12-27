import type { BufferAttribute } from "three";

const ranges = new WeakMap<BufferAttribute, { start: number; count: number }>(),
  stay = (): void => {};
/** Sends the first n rows of a buffer that changes every frame. Without a range three.js sends all of it, 2.5 KB for each of 70 buffers, and Safari makes a copy of its own of every one. The range stays for the next frame; three.js would empty the list after each upload and make it anew. */
export const sendRows = (a: BufferAttribute, n: number): void => {
  let range = ranges.get(a);
  if (!range) {
    range = { start: 0, count: 0 };
    ranges.set(a, range);
    a.clearUpdateRanges();
    a.updateRanges.push(range);
    a.clearUpdateRanges = stay;
  }
  range.count = n * a.itemSize;
  a.needsUpdate = true;
};
