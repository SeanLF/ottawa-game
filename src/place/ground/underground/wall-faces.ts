import { BOTH, face, type Heap, type Node, type Spot } from "../../nature/water/extruded-banks.ts";
import type { Sheet } from "./passages.ts";

export const lay = (h: Heap, { v, t }: Sheet, kind: number, show = BOTH) => {
  for (let k = 0; k < t.length; k += 3) {
    const p = [0, 1, 2].map((c): Spot => [v[t[k + c] * 3], v[t[k + c] * 3 + 1], v[t[k + c] * 3 + 2]]);
    face(
      h,
      p,
      p.map(([x, y]) => [x, y]),
      kind,
      p[0][2] - 9,
      show,
    );
  }
};
export const nodesOf = (n: number[]): Node[] => {
  let s = 0;
  return Array.from({ length: n.length / 6 }, (_, k) => {
    const [x, y, ox, oy, level, top] = n.slice(k * 6, k * 6 + 6);
    if (k) s += Math.hypot(x - n[k * 6 - 6], y - n[k * 6 - 5]);
    return { x, y, ox, oy, level, top, s };
  });
};
export { barriers } from "./barriers.ts";
