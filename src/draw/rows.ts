import type { BufferAttribute, InterleavedBuffer } from "three";

type Rows = BufferAttribute | InterleavedBuffer;
const ranges = new WeakMap<Rows, { start: number; count: number }>(),
  stay = (): void => {};
export const sendRows = (a: Rows, n: number): void => {
  let range = ranges.get(a);
  if (!range) {
    range = { start: 0, count: 0 };
    ranges.set(a, range);
    a.clearUpdateRanges();
    a.updateRanges.push(range);
    a.clearUpdateRanges = stay;
  }
  range.count = n * ("stride" in a ? a.stride : a.itemSize);
  a.needsUpdate = true;
};
