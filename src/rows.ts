import type { BufferAttribute } from "three";

const ranges = new WeakMap<BufferAttribute, { start: number; count: number }>();
/** Sends the first n rows of a buffer that changes every frame. Without a range three.js sends all of it, 2.5 KB for each of 70 buffers, and Safari makes a copy of its own of every one. */
export const sendRows = (a: BufferAttribute, n: number): void => {
  const range = ranges.get(a) ?? { start: 0, count: 0 };
  ranges.set(a, range);
  range.count = n * a.itemSize;
  if (!a.updateRanges.length) a.updateRanges.push(range);
  a.needsUpdate = true;
};
