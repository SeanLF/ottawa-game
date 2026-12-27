export interface Spot {
  x: number;
  y: number;
}
/** What a shot does to the people round it: who was hit and when, who ducks, and from where everybody runs. */
export interface Fright {
  hit: ReadonlyMap<object, number>;
  ducked: ReadonlyMap<object, number>;
  bang: (Spot & { t: number; far: number }) | null;
}
export interface Lengths {
  struck: number;
  duck: number;
}
export type Plight =
  { act: "struck" | "holds" | "duck"; since: number; lies?: true } | { act: "jog"; from: Spot } | null;

export const PEACE: Fright = { hit: new Map(), ducked: new Map(), bang: null };
const RUNS = 9,
  SOON = 0.8;
/** Whoever is hit goes down, holds the spot and stays there. Whom a shot only passed ducks first. Everybody near enough runs from the bang for a while, not all at the same instant. */
export const plight = (
  who: object,
  at: Spot,
  own: number,
  { hit, ducked, bang }: Fright,
  t: number,
  { struck, duck }: Lengths,
): Plight => {
  const since = hit.get(who),
    low = ducked.get(who);
  if (since !== undefined)
    return t - since < struck ? { act: "struck", since, lies: true } : { act: "holds", since, lies: true };
  if (low !== undefined && t - low < duck) return { act: "duck", since: low };
  if (
    !bang ||
    t - bang.t > RUNS ||
    t - bang.t < SOON * (own % 1) ||
    Math.hypot(at.x - bang.x, at.y - bang.y) > bang.far
  )
    return null;
  return { act: "jog", from: bang };
};
