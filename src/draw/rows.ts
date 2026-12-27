import type { BufferAttribute } from "three";

const ranges = new WeakMap<BufferAttribute, { start: number; count: number }>(),
  stay = (): void => {};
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
