/** A bridge, the street below it and the things on both are at one place on the map. Whoever is on one of them meets only what stands on his own storey. */
export const STOREY = 2.5;
/** `foot` is the ground a thing stands on; null when nobody knows it, and then it is met as before. */
export const met = (his: number | null, foot: number | null | undefined): boolean =>
  his === null || foot === null || foot === undefined || Math.abs(foot - his) < STOREY;
/** How far he is over the ground, for the height of the houses there: on a bridge that is the height of the bridge too. */
export const over = (ground: number | null, deck: number | null, his: number, lift: number): number =>
  ground !== null && deck !== null && his > deck - STOREY ? Math.max(lift, his - ground) : lift;
