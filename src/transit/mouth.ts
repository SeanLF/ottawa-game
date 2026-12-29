export interface Above {
  deck: (x: number, y: number) => number | null;
  ground: (x: number, y: number) => number | null;
}
export const DECK = 1.15,
  SOIL = 0.5;
export const mouthHigh = (high: number, at: { deck: number | null; ground: number | null }): number =>
  at.deck !== null ? Math.min(high, at.deck - DECK) : at.ground !== null ? Math.min(high, at.ground - SOIL) : high;
export const mouthTop = (high: number, above: Above, x: number, y: number): number =>
  mouthHigh(high, { deck: above.deck(x, y), ground: above.ground(x, y) });
