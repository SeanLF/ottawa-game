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
export const entered = (at: number, way: Way): number => {
  if (same(way, CODE[at])) return at + 1;
  return at === 2 && same(way, CODE[1]) ? 2 : same(way, CODE[0]) ? 1 : 0;
};

const ears = new Set<() => void>();
let on = false,
  at = 0;
try {
  on = localStorage.getItem(KEEP) === "1";
} catch (e) {
  console.warn("the saved cheat could not be read", String(e));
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
  push: (way: Way): boolean => {
    at = entered(at, way);
    if (at < CODE.length) return false;
    at = 0;
    on = !on;
    try {
      localStorage.setItem(KEEP, on ? "1" : "0");
    } catch {}
    for (const f of ears) f();
    return true;
  },
};
