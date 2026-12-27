import { CELL, name } from "../core/core";

interface List {
  kinds: readonly { name: string }[];
  rows: Record<
    string,
    readonly (readonly [kind: number, x: number, y: number, face: number, seed: number, ...rest: unknown[]])[]
  >;
}
/** Furniture of some kinds around a place, from the list the streets are furnished with. */
export const stands =
  (list: () => List | undefined) =>
  (
    kinds: readonly string[],
    x: number,
    y: number,
    far: number,
  ): { kind: string; x: number; y: number; face: number; seed: number }[] => {
    const all = list(),
      found = [];
    if (!all) return [];
    for (let i = Math.floor((x - far) / CELL); i <= Math.floor((x + far) / CELL); i += 1)
      for (let j = Math.floor((y - far) / CELL); j <= Math.floor((y + far) / CELL); j += 1)
        for (const [k, px, py, face, seed] of all.rows[name(i, j)] ?? []) {
          const { name: kind } = all.kinds[k];
          if (kinds.includes(kind) && Math.hypot(px - x, py - y) < far) found.push({ kind, x: px, y: py, face, seed });
        }
    return found;
  };
