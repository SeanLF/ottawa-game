import { box, dim, dyed, type Frame, rect, type Sink } from "../houses/sink.ts";
import type { Stack } from "./stock.ts";

const HALF = 0.36,
  BRICK = dyed("#7a4634", "brick");
/** Brick chimneys on a house whose front runs from a to b, open to the sky on no side. From afar they have no cap. */
export const stacks = (
  s: Sink,
  [ax, ay]: readonly number[],
  [bx, by]: readonly number[],
  base: number,
  list: readonly Stack[],
  fine: boolean,
): void => {
  const long = Math.hypot(bx - ax, by - ay),
    dx = (bx - ax) / long,
    dy = (by - ay) / long;
  for (const [along, behind, top] of list) {
    const x = ax + dx * along - dy * behind,
      y = ay + dy * along + dx * behind,
      low = top - 2.6;
    for (const way of [1, -1]) {
      const f: Frame = { ax: x, ay: y, dx: dx * way, dy: dy * way, base, long: 2 * HALF, top };
      box(s, f, -HALF, HALF, low, top, 0, HALF, BRICK);
      if (fine) {
        box(s, f, -HALF - 0.07, HALF + 0.07, top - 0.34, top - 0.16, 0, HALF + 0.07, dim(BRICK, 1.12));
        rect(s, f, -HALF * 0.6, HALF * 0.6, top - 0.02, top + 0.02, HALF * 0.6, dim(BRICK, 0.15));
      }
    }
  }
};
