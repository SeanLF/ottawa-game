const SLOTS = 4096;
interface Laid {
  cell: number;
  next: number;
}
export const cellOf = (i: number, j: number): number => ((i + 4096) << 13) | (j + 4096);
const slotOf = (cell: number): number => ((cell >> 13) * 67 + (cell & 8191)) & (SLOTS - 1);

/** What is in the street in this frame, found by its cell of `size` metres. It is laid out anew every frame into the same pieces, so nothing is thrown away.
 * To visit a cell: for (let q = c.first(i, j); q >= 0; q = c.next(q)) c.all[q]. */
export const cells = <T extends object>(size: number, blank: () => T) => {
  const all: (T & Laid)[] = [],
    heads = new Int32Array(SLOTS).fill(-1),
    tails = new Int32Array(SLOTS);
  let used = 0;
  const seek = (from: number, cell: number): number => {
    let q = from;
    while (q >= 0 && all[q].cell !== cell) q = all[q].next;
    return q;
  };
  return {
    all,
    clear: (): void => {
      heads.fill(-1);
      used = 0;
    },
    add: (x: number, y: number): T => {
      const cell = cellOf(Math.floor(x / size), Math.floor(y / size)),
        slot = slotOf(cell),
        one = (all[used] ??= { ...blank(), cell, next: -1 });
      one.cell = cell;
      one.next = -1;
      if (heads[slot] < 0) heads[slot] = used;
      else all[tails[slot]].next = used;
      tails[slot] = used;
      used += 1;
      return one;
    },
    first: (i: number, j: number): number => {
      const cell = cellOf(i, j);
      return seek(heads[slotOf(cell)], cell);
    },
    next: (q: number): number => seek(all[q].next, all[q].cell),
  };
};
