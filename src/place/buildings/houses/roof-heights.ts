import { type Field, field } from "../../../base/design/height-grid.ts";
import type { Heap } from "./mesh-builder.ts";

const UP = 0.3,
  WIDE = 0.3,
  OVER = 2;
export const topsOf = (
  built: readonly { sink: { solid: Pick<Heap, "at" | "up" | "index"> }; home: readonly [number, number, number] }[],
): Field => {
  const out: number[] = [];
  for (const {
    sink: {
      solid: { at, up, index },
    },
    home: [, , base],
  } of built)
    for (let k = 0; k < index.length; k += 3) {
      const [a, b, c] = [index[k] * 3, index[k + 1] * 3, index[k + 2] * 3];
      if (up[a + 1] < UP || Math.max(at[a + 1], at[b + 1], at[c + 1]) < base + OVER) continue;
      const ex = at[b] - at[a],
        ey = at[b + 2] - at[a + 2],
        fx = at[c] - at[a],
        fy = at[c + 2] - at[a + 2],
        long = Math.max(Math.hypot(ex, ey), Math.hypot(fx, fy), Math.hypot(ex - fx, ey - fy));
      if (Math.abs(ex * fy - ey * fx) < WIDE * long) continue;
      for (const v of [a, b, c]) out.push(at[v], -at[v + 2], at[v + 1]);
    }
  return field(out);
};
