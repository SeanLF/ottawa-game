import told from "./uses.json" with { type: "json" };

const open = new Set(told.open),
  shops = told.shops as Record<string, number[]>,
  ON = 1.5;
/** Is there anything to sell or to visit in this building? Written by uses.py; nothing known means no. */
export const used = (own: number): boolean => open.has(own);
/** Does the data have a shop at this stretch of a wall of a house of flats? The signs of the page end 1400 m from the middle, this goes on to the edge. */
export const shopAt = (
  own: number,
  [ax, ay, bx, by]: ArrayLike<number> & Iterable<number>,
  from: number,
  to: number,
): boolean => {
  const at = shops[own],
    long = Math.hypot(bx - ax, by - ay) || 1,
    ux = (bx - ax) / long,
    uy = (by - ay) / long;
  for (let k = 0; k < (at?.length ?? 0); k += 2) {
    const dx = at[k] - ax,
      dy = at[k + 1] - ay,
      u = dx * ux + dy * uy;
    if (Math.abs(dx * uy - dy * ux) < ON && u >= from && u <= to) return true;
  }
  return false;
};
