import { holds, toRing } from "./dock.ts";

const AWAY = -900,
  HALVES = 7,
  RIM = 0.4;
const within = (x: number, y: number): boolean => holds(x, y) || toRing(x, y) < RIM;
/** Moves the corners of the faces that stand in the canal basin of 1893 out of sight. A face that reaches into it ends at its edge. `at` holds the corners as three.js has them, `index` the triangles; the faces are those of src/water/sweep.ts: four corners, of which the first two and the last two are its long sides. Says whether anything changed. */
export const unwalled = (at: Float32Array, index: readonly number[]): boolean => {
  const inside = (k: number): boolean => within(at[k * 3], -at[k * 3 + 2]),
    sink = (some: readonly number[]): void => {
      for (const k of some) at[k * 3 + 1] = AWAY;
    };
  /** Brings the corner inside to where the line to the one outside crosses the edge. */
  const drawn = (dry: number, wet: number): void => {
    let [low, high] = [0, 1];
    const from = [0, 1, 2].map((q) => at[dry * 3 + q]),
      to = [0, 1, 2].map((q) => at[wet * 3 + q]),
      on = (t: number): number[] => from.map((v, q) => v + (to[q] - v) * t);
    for (let k = 0; k < HALVES; k += 1) {
      const mid = (low + high) / 2,
        [x, , z] = on(mid);
      if (within(x, -z)) high = mid;
      else low = mid;
    }
    at.set(on(low), wet * 3);
  };
  let changed = false;
  for (let k = 0; k < index.length; k += 3) {
    const a = index[k],
      four = index[k + 3] === a && index[k + 4] === index[k + 2],
      face = [a, index[k + 1], index[k + 2], ...(four ? [index[k + 5]] : [])],
      wet = face.map(inside),
      many = wet.filter(Boolean).length;
    if (four) k += 3;
    if (!many) continue;
    changed = true;
    if (many === face.length || !four) {
      sink(face);
      continue;
    }
    for (const [p, q] of [
      [0, 1],
      [3, 2],
    ])
      if (wet[p] !== wet[q]) drawn(face[wet[p] ? q : p], face[wet[p] ? p : q]);
  }
  return changed;
};
