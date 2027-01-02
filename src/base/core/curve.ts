import { MathUtils } from "three";

export const smooth = (t: number): number => t * t * (3 - 2 * t);
export const eased = (t: number): number => MathUtils.smoothstep(t, 0, 1);
export const share = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
