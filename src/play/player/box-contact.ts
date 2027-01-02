import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { type Box, offBoxes } from "../../base/core/body-collision.ts";
import type { Round } from "./hull.ts";

type Point = Pick<Box, "x" | "y">;

interface Street {
  boxes: Iterable<Box>;
  hull: () => readonly Round[];
  yields: (box: Box, dx: number, dy: number) => number;
}

interface Touch {
  at: Point;
  n: Point;
  deep: number;
}

export const againstBoxes = (me: Point, m: Pick<Motion, "face">, { boxes, hull, yields }: Street) => {
  let met: Box | null = null,
    touch: Touch | null = null;
  for (const box of boxes)
    for (const [nose, wide] of hull()) {
      const nx = me.x + Math.cos(m.face) * nose,
        ny = me.y + Math.sin(m.face) * nose,
        [cx, cy] = offBoxes([box], nx, ny, wide);
      if (cx === nx && cy === ny) continue;
      const mine = yields(box, nx - cx, ny - cy),
        deep = Math.hypot(cx - nx, cy - ny),
        n = { x: (cx - nx) / deep, y: (cy - ny) / deep };
      met = box;
      if (deep > (touch?.deep ?? 0)) touch = { at: { x: nx - n.x * wide, y: ny - n.y * wide }, n, deep };
      me.x += (cx - nx) * mine;
      me.y += (cy - ny) * mine;
    }
  return { met, touch };
};
