/** What the page answers for one square metre of street, and what is drawn there. Heights in metres over the sea. */
export interface Square {
  ground: number;
  /** The highest thing drawn here, seen from above; the lowest and the highest of the squares around it too. */
  top: number;
  least: number;
  most: number;
  /** How high the house stands that stops him, over the ground; 0 for none. */
  house: number;
  /** Whether others count it as wall, such as people and the places where he may stand. */
  solid: boolean;
  deck: number | null;
  /** Metres to the nearest wall, rail or post that stops him. */
  held: number;
}
export type Fault = "wall unseen" | "solid unseen" | "deck unseen" | "drawn, open";
const STOPS = 0.9,
  SEEN = 0.5,
  STANDS = 1.2,
  DECK = 1,
  NEAR = 1.6;
export const verdict = ({ ground, top, least, most, house, solid, deck, held }: Square): Fault | null => {
  if (deck !== null && deck > ground + STOPS && most < deck - DECK) return "deck unseen";
  if (house > STOPS && most < ground + SEEN) return "wall unseen";
  if (solid && house <= STOPS && most < ground + SEEN) return "solid unseen";
  if (
    house <= STOPS &&
    !solid &&
    least > ground + STANDS &&
    held > NEAR &&
    (deck === null || (Math.abs(top - deck) > DECK && top > deck))
  )
    return "drawn, open";
  return null;
};
export interface Spot {
  x: number;
  y: number;
}
export interface Patch<K> extends Spot {
  key: K;
  squares: number;
}
/** Squares that touch each other and say the same are one place. */
export const patches = <K>(all: readonly (Spot & { key: K })[]): Patch<K>[] => {
  const at = new Map(all.map((s) => [`${s.x},${s.y}`, s])),
    out: Patch<K>[] = [];
  for (const first of all) {
    if (!at.delete(`${first.x},${first.y}`)) continue;
    const mine = [first];
    for (const s of mine)
      for (let dx = -1; dx <= 1; dx += 1)
        for (let dy = -1; dy <= 1; dy += 1) {
          const k = `${s.x + dx},${s.y + dy}`,
            o = at.get(k);
          if (o && o.key === first.key) {
            at.delete(k);
            mine.push(o);
          }
        }
    const mx = mine.reduce((a, s) => a + s.x, 0) / mine.length,
      my = mine.reduce((a, s) => a + s.y, 0) / mine.length,
      mid = mine.reduce((a, s) => (Math.hypot(s.x - mx, s.y - my) < Math.hypot(a.x - mx, a.y - my) ? s : a));
    out.push({ key: first.key, x: mid.x, y: mid.y, squares: mine.length });
  }
  return out;
};
