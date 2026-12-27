import type { Shut } from "../road/shut.ts";
import { dry, feet, type Land } from "./afoot.ts";

export interface Ground extends Land {
  shut?: Shut;
}
interface Spot {
  x: number;
  y: number;
  z: number;
}
/** Whether somebody may stand here: not in water, and not on a road for cars alone. Whoever is on one already may leave it. */
export const may = (land: Ground, x: number, y: number, z: number, was?: Spot): boolean => {
  if (!dry(land, x, y)) return false;
  if (!land.shut) return true;
  return (
    !(land.shut(x, y, z) || land.shut(x, y, feet(land, x, y, z) ?? z)) ||
    (was !== undefined && land.shut(was.x, was.y, was.z))
  );
};
/** Where a thing or somebody who waits stands, of whom nobody knows more than the place: on a bridge, but never on one for cars alone. */
export const stands = (land: Pick<Ground, "deck" | "height" | "shut">, x: number, y: number): number | null => {
  const deck = land.deck(x, y);
  return deck !== null && !land.shut?.(x, y, deck) ? deck : land.height(x, y);
};
interface Way {
  ends: readonly [number, number];
  long: number;
}
const FAR = 5,
  ROOM = 1.5;
/** No bridge here and none right beside it: somebody at the railing of a bridge is not beside it on the ground. */
const sky = (land: Ground, x: number, y: number): boolean =>
  (land.on?.(x, y, Infinity) ?? null) === null &&
  [
    [0, 0],
    [ROOM, 0],
    [-ROOM, 0],
    [0, ROOM],
    [0, -ROOM],
  ].every(([a, b]) => land.deck(x + a, y + b) === null);
/** The height of a way at every metre, as somebody has it who comes walking from the open sky: under a bridge he is under it, and on it on it. Null while the ground is not there yet. */
export const grades = (
  land: Ground,
  ways: readonly Way[],
  meets: ReadonlyMap<number, readonly number[]>,
  spot: (way: number, s: number) => readonly [x: number, y: number, ...rest: number[]],
) => {
  const made = new Map<number, Float32Array>();
  const run = (k: number, from: number, z: number, out: Float32Array): void => {
    for (const by of [1, -1]) {
      let now = z;
      for (let s = from; s >= 0 && s < out.length; s += by) {
        if (!Number.isNaN(out[s]) && s !== from) break;
        const [x, y] = spot(k, Math.min(s, ways[k].long));
        now = feet(land, x, y, now) ?? now;
        out[s] = now;
      }
    }
  };
  const of = (k: number, seen: readonly number[] = []): Float32Array | null => {
    const had = made.get(k);
    if (had) return had;
    const n = Math.ceil(ways[k].long) + 1,
      out = new Float32Array(n).fill(NaN),
      free: [number, number][] = [];
    for (let s = 0; s < n; s += 1) {
      const [x, y] = spot(k, Math.min(s, ways[k].long)),
        z = land.height(x, y);
      if (z === null) return null;
      if (sky(land, x, y)) free.push([s, z]);
    }
    if (free.length) {
      for (const [s, z] of free)
        out[s] = land.low
          ? (feet(land, ...(spot(k, Math.min(s, ways[k].long)).slice(0, 2) as [number, number]), z) ?? z)
          : z;
      for (const [s, z] of free)
        for (const by of [1, -1]) if (s + by >= 0 && s + by < n && Number.isNaN(out[s + by])) run(k, s, z, out);
    } else {
      for (const end of [0, 1] as const)
        for (const o of seen.length < FAR ? (meets.get(ways[k].ends[end]) ?? []) : []) {
          if (o === k || seen.includes(o) || !Number.isNaN(out[0])) continue;
          const other = of(o, [...seen, k]);
          if (other) run(k, end ? n - 1 : 0, other[ways[o].ends[0] === ways[k].ends[end] ? 0 : other.length - 1], out);
        }
      if (Number.isNaN(out[0])) {
        if (seen.length) return null;
        const [x, y] = spot(k, 0);
        run(k, 0, stands(land, x, y) ?? 0, out);
      }
    }
    made.set(k, out);
    return out;
  };
  return {
    at: (way: number, s: number): number | null => {
      const z = of(way);
      return z ? z[Math.max(0, Math.min(z.length - 1, Math.round(s)))] : null;
    },
    all: (way: number): Float32Array | null => of(way),
    forget: () => made.clear(),
  };
};
