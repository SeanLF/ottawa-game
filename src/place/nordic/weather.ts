export type Tint = readonly [number, number, number];
const MOST = 0.28,
  FROM = 0.35,
  FULL = 0.85;
export const weathered = ([r, g, b]: Tint): Tint => {
  const high = Math.max(r, g, b),
    sharp = high > 0 ? (high - Math.min(r, g, b)) / high : 0,
    t = Math.min(1, Math.max(0, (sharp - FROM) / (FULL - FROM))),
    keep = 1 - MOST * t * t * (3 - 2 * t),
    grey = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [grey + (r - grey) * keep, grey + (g - grey) * keep, grey + (b - grey) * keep];
};
