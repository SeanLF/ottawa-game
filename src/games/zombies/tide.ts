export type Grows = readonly (readonly [at: number, total: number])[];
const SLOW = 0.5, FAST = 1.2, EAGER = 1.2, LAGS = 0.75;
/** How many should have turned in all, `t` seconds after the start. */
export const wanted = (grows: Grows, t: number): number => {
  const k = grows.findIndex(([at]) => at > t);
  if (k < 0) return grows[grows.length - 1][1];
  if (k === 0) return grows[0][1];
  const [[from, low], [to, high]] = [grows[k - 1], grows[k]];
  return low + ((high - low) * (t - from)) / (to - from);
};
export const lasts = (grows: Grows): number => grows[grows.length - 1][0];
/** How fast they come on: 1 on time, less when too many have turned already, more when too few have. */
export const keen = (ever: number, want: number): number => Math.max(SLOW, Math.min(FAST, 1 + (EAGER * (want - ever)) / want));
/** How many more walk in from further away. Never an empty street before the end. */
export const arrive = (ever: number, want: number, left: number): number => Math.max(left ? 0 : 1, Math.floor(left ? want * LAGS - ever : want - ever));
