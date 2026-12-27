import { type Blueprint, heightOf, placed } from "./blueprint.ts";
import type { View } from "./house";

/** The walls of glass of a hall as openings in the city, and who sees through them. */
export const viewsOf = (h: Pick<Blueprint, "at" | "facing" | "street" | "views" | "levels">): View[] => {
  const { page, own, turn } = placed(h);
  return h.views.map(({ level, at, turn: way, half, low, high, from: [x0, y0, x1, y1], corner }) => {
    const a = turn(way),
      floor = h.street + heightOf(h, level) - 1;
    return {
      corner,
      o: { at: page(at), out: [Math.cos(a), Math.sin(a)], half, low: h.street + low, high: h.street + high },
      sees: (x, y, z) => {
        const [p, q] = own(x, y);
        return z > floor && p > x0 && p < x1 && q > y0 && q < y1;
      },
    };
  });
};
