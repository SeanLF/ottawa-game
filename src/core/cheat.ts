/** The code that shows everything in every city: up, up, down, down, left, right, left, right in the inventory. The same again takes it back. */
export type Way = readonly [across: number, up: number];
export const CODE: readonly Way[] = [
  [0, 1],
  [0, 1],
  [0, -1],
  [0, -1],
  [-1, 0],
  [1, 0],
  [-1, 0],
  [1, 0],
];
const KEEP = "everything",
  same = (a: Way, b: Way): boolean => Math.sign(a[0]) === b[0] && Math.sign(a[1]) === b[1];
/** How far into the code he is after one more push. A wrong one starts again, and may be the first of it itself. */
export const entered = (at: number, way: Way): number => {
  if (same(way, CODE[at])) return at + 1;
  return at === 2 && same(way, CODE[1]) ? 2 : same(way, CODE[0]) ? 1 : 0;
};

const ears = new Set<() => void>();
let on = false,
  at = 0;
try {
  on = localStorage.getItem(KEEP) === "1";
} catch {
  /* no memory, no code */
}
export const cheat = {
  get on(): boolean {
    return on;
  },
  heard: (f: () => void): (() => void) => {
    ears.add(f);
    return () => {
      ears.delete(f);
    };
  },
  /** Says whether this push finished the code. */
  push: (way: Way): boolean => {
    at = entered(at, way);
    if (at < CODE.length) return false;
    at = 0;
    on = !on;
    try {
      localStorage.setItem(KEEP, on ? "1" : "0");
    } catch {
      /* it holds until he leaves */
    }
    for (const f of ears) f();
    return true;
  },
};
