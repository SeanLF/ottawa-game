import { MathUtils } from "three";
export const small: {
  sat: number | null;
  led: { face: number; pace: number } | null;
} = { sat: null, led: null };
const DOWN = 0.28,
  STAYS = 1.9,
  UP = 0.55;
export const SITS = DOWN + STAYS + UP;
export const satAt = (t: number | null): number =>
  t === null
    ? 0
    : Math.min(MathUtils.smoothstep(t / DOWN, 0, 1), 1 - MathUtils.smoothstep((t - DOWN - STAYS) / UP, 0, 1));
