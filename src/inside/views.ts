import { type Blueprint, placed } from "./blueprint.ts";
import type { View } from "./house";

/** The walls of glass of a hall as openings in the city, and who sees through them. */
export const viewsOf = (h: Pick<Blueprint, "at" | "facing" | "street" | "views">): View[] => {
  const { page, own, turn } = placed(h);
  return h.views.map(({ at, turn: way, half, low, high, from: [x0, y0, x1, y1] }) => {
    const a = turn(way);
    return { o: { at: page(at), out: [Math.cos(a), Math.sin(a)], half, low: h.street + low, high: h.street + high }, sees: (x, y) => { const [p, q] = own(x, y); return p > x0 && p < x1 && q > y0 && q < y1; } };
  });
};
