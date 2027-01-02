import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import rules from "./kerb.json" with { type: "json" };
import { joined } from "./path-coordinates.ts";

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
  const [order, count] = MeshoptSimplifier.compactMesh(index),
    at = new Float32Array(count * 3),
    own = new Float32Array(count * 2);
  for (let v = 0; v < order.length; v++) {
    const to = order[v];
    if (to >= count) continue;
    for (let i = 0; i < 3; i++) at[to * 3 + i] = positions[v * 3 + i];
    for (let i = 0; i < 2; i++) own[to * 2 + i] = uvs[v * 2 + i];
  }
  return { index, positions: at, uvs: own };
};
export const slimReady = MeshoptSimplifier.ready;
export const slimmed = ({ index, positions, uvs }: Sheet, [x0, y0, span]: readonly [number, number, number]): Slim => {
  const count = positions.length / 3,
    near = positions.map((v, k) => (k % 3 === 0 ? v - x0 : k % 3 === 2 ? v + y0 : v)),
    root = joined(count, index),
    laid = uvs.map((v, k) => v - uvs[root(k >> 1) * 2 + (k % 2)]),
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
    const a = index[k],
      b = index[k + 1],
      c = index[k + 2],
      along = positions[a * 3] - x0 + positions[b * 3] - x0 + positions[c * 3] - x0,
      up = 0 - positions[a * 3 + 2] - y0 - positions[b * 3 + 2] - y0 - positions[c * 3 + 2] - y0;
    parts[later(along) + 2 * later(up)].push(a, b, c);
  }
  return parts.filter((part) => part.length).map((part) => compact(Uint32Array.from(part), positions, uvs));
};
