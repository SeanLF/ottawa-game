import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import { joined } from "./along.ts";
import rules from "./kerb.json" with { type: "json" };

interface Sheet {
  index: readonly number[];
  positions: Float32Array;
  uvs: Float32Array;
}
export interface Slim {
  index: Uint32Array;
  positions: Float32Array;
  uvs: Float32Array;
}
const PATTERN = [rules.pattern, rules.pattern];
const compact = (index: Uint32Array, positions: Float32Array, uvs: Float32Array): Slim => {
  const place = new Map<number, number>(),
    order = index.map((v) => {
      const had = place.get(v) ?? place.size;
      place.set(v, had);
      return had;
    }),
    used = [...place.keys()],
    of = (list: Float32Array, size: number): Float32Array =>
      Float32Array.from({ length: used.length * size }, (_, k) => list[used[Math.floor(k / size)] * size + (k % size)]);
  return { index: order, positions: of(positions, 3), uvs: of(uvs, 2) };
};
export const slimReady = MeshoptSimplifier.ready;
export const slimmed = ({ index, positions, uvs }: Sheet, [x0, y0, span]: readonly [number, number, number]): Slim => {
  const count = positions.length / 3,
    near = Float32Array.from(positions, (v, k) => (k % 3 === 0 ? v - x0 : k % 3 === 2 ? v + y0 : v)),
    root = joined({ x: Array.from({ length: count }, () => 0), index }),
    laid = Float32Array.from(uvs, (v, k) => v - uvs[root(k >> 1) * 2 + (k % 2)]),
    edge = (v: number): boolean => Math.abs(v) < 0.001 || Math.abs(v - span) < 0.001,
    held = Uint8Array.from({ length: count }, (_, k) => Number(edge(near[k * 3]) || edge(-near[k * 3 + 2]))),
    [kept] = MeshoptSimplifier.simplifyWithAttributes(
      Uint32Array.from(index),
      near,
      3,
      laid,
      2,
      PATTERN,
      held,
      0,
      rules.smooth,
      ["ErrorAbsolute"],
    );
  return compact(kept, positions, uvs);
};
export const quarters = (
  { index, positions, uvs }: Slim,
  [x0, y0, span]: readonly [number, number, number],
): Slim[] => {
  const parts: number[][] = [[], [], [], []],
    later = (sum: number): number => Number(sum > 1.5 * span);
  for (let k = 0; k < index.length; k += 3) {
    const corners = [index[k], index[k + 1], index[k + 2]],
      along = corners.reduce((sum, v) => sum + positions[v * 3] - x0, 0),
      up = corners.reduce((sum, v) => sum - positions[v * 3 + 2] - y0, 0);
    parts[later(along) + 2 * later(up)].push(...corners);
  }
  return parts.filter((part) => part.length).map((part) => compact(Uint32Array.from(part), positions, uvs));
};
