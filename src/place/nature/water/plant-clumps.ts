import type { Node } from "./extruded-banks.ts";
import { bankAt, spotOn } from "./shore-edges.ts";
import rules from "./shore-plants.json" with { type: "json" };

export interface Clump {
  kind: "reed" | "bloom";
  x: number;
  y: number;
  z: number;
  high: number;
  wide: number;
  turn: number;
  only: "solarpunk";
}
const between = ([a, b]: number[], t: number) => a + (b - a) * t;
export const clumps = (nodes: Node[], wide: (s: number) => number, hash: (x: number, y: number) => number): Clump[] => {
  const { every, off, many, spread, open, deepest, blooms } = rules.clumps,
    from = nodes[0].s,
    to = nodes[nodes.length - 1].s,
    seed = nodes[0].x * 0.7 + nodes[0].y,
    out: Clump[] = [];
  for (let s = from + 0.6, k = 0; s < to - 0.5; s += between(every, hash(seed, k * 3.7)), k += 1) {
    if (hash(k * 5.3, seed + 1) < open) continue;
    const big = hash(seed + k, 4.1),
      mid = between(off, hash(k + 0.5, seed * 1.3)),
      reach = between(spread, big),
      count = Math.round(between(many, big * (0.7 + 0.3 * hash(k, seed))));
    for (let n = 0; n < count; n += 1) {
      const r = reach * Math.sqrt((n + 0.3) / count),
        turn = n * 2.4 + hash(k, n) * 1.3,
        at = Math.min(to, Math.max(from, s + Math.cos(turn) * r * 1.25)),
        gap = Math.max(deepest, mid + Math.sin(turn) * r) * wide(at),
        [x, y, node] = spotOn(nodes, at, gap),
        one = hash(n + k * 1.9, seed),
        kind = one < blooms ? "bloom" : "reed",
        [high, broad] = rules.clumps[kind];
      out.push({
        kind,
        x,
        y,
        z: bankAt(node, gap / wide(at)) - 0.06,
        high: high * (1.05 - 0.45 * (r / reach) ** 2) * (0.7 + 0.45 * hash(one, n)),
        wide: broad * (0.65 + 0.6 * hash(n, one)),
        turn: one * 6.28,
        only: "solarpunk",
      });
    }
  }
  return out;
};
