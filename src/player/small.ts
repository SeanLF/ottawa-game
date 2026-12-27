export const small: {
  sat: number | null;
  led: { face: number; pace: number } | null;
} = { sat: null, led: null };
const DOWN = 0.28,
  STAYS = 1.9,
  UP = 0.55;
const eased = (t: number): number => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};
export const SITS = DOWN + STAYS + UP;
export const satAt = (t: number | null): number =>
  t === null ? 0 : Math.min(eased(t / DOWN), 1 - eased((t - DOWN - STAYS) / UP));
