import { MeshoptSimplifier } from "meshoptimizer";

await MeshoptSimplifier.ready;
const WEIGHT = [0.25, 0.25, 0.25, 1.5, 1.5, 1.5, 3],
  PROTECT = 2;
export const looksOf = (up: ArrayLike<number>, tone: ArrayLike<number>) => {
  const n = up.length / 3,
    out = new Float32Array(n * 7);
  for (let k = 0; k < n; k += 1)
    out.set([up[k * 3], up[k * 3 + 1], up[k * 3 + 2], ...[0, 1, 2, 3].map((q) => tone[k * 4 + q] / 255)], k * 7);
  return out;
};
export const plainer = (
  index: Uint32Array,
  at: Float32Array,
  tone: number[],
  attr: Float32Array,
  goal: number,
  error = 0.12,
) => {
  const spots = new Map<string, Set<string>>(),
    place = (k: number) => [at[k * 3], at[k * 3 + 1], at[k * 3 + 2]].map((v) => Math.round(v * 2e4)).join(),
    ink = (k: number) => tone.slice(k * 4, k * 4 + 4).join(),
    keep = new Uint8Array(at.length / 3);
  for (let k = 0; k < keep.length; k += 1) spots.set(place(k), (spots.get(place(k)) ?? new Set<string>()).add(ink(k)));
  for (let k = 0; k < keep.length; k += 1) {
    const spot = spots.get(place(k));
    if (!spot) throw new Error("no spot");
    if (spot.size > 1) keep[k] = PROTECT;
  }
  return new Uint32Array(
    MeshoptSimplifier.simplifyWithAttributes(
      index,
      at,
      3,
      attr,
      7,
      WEIGHT,
      keep,
      Math.min(index.length, goal * 3),
      error,
      ["Prune", "Permissive"],
    )[0],
  );
};
