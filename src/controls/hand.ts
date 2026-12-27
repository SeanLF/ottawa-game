export interface Spot {
  x: number;
  y: number;
  at: number;
}
const STIR = { px: 12, ms: 200 };
export const stirred = (trail: readonly Spot[], spot: Spot, steering: boolean): { trail: Spot[]; real: boolean } => {
  const recent = [...trail.filter((one) => spot.at - one.at <= STIR.ms), spot];
  return {
    trail: recent,
    real: !steering && recent.some((one) => Math.hypot(spot.x - one.x, spot.y - one.y) >= STIR.px),
  };
};
export const taken = (was: ReadonlySet<string>, down: ReadonlySet<string>): boolean =>
  [...down].some((k) => !was.has(k));
