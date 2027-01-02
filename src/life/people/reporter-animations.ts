import { wrap } from "../../base/core/angle-wrap.ts";

import type { Hold } from "./arm-poses.ts";

const arms: Hold["arms"] = {
  r: [
    [-0.1, -0.07, 0.45],
    [0.55, -0.28, 0.78],
    [0.75, 0.46, -0.46],
  ],
};
export const ASKS: Record<string, Hold & { turned?: boolean }> = {
  asks: { base: "walk", arms, turned: true },
  "asks-stand": { base: "stand", most: 24, arms },
};
export const backwards = (act: string): boolean => ASKS[act]?.turned === true;
export interface Asks {
  ahead: boolean;
  goes: number;
}
const AHEAD = [0.2, 0.8],
  BENDS = 0.35,
  TURNS = 3.2;
export const HURRY = 1.5;
export const facesHim = (s: Asks, face: number, along: number, toHim: number, dt: number): number => {
  s.ahead = along > (s.ahead ? AHEAD[0] : AHEAD[1]);
  const wish = s.ahead ? s.goes + Math.PI + Math.max(-BENDS, Math.min(BENDS, wrap(toHim - s.goes - Math.PI))) : s.goes;
  return wrap(face + Math.max(-TURNS * dt, Math.min(TURNS * dt, wrap(wish - face))));
};
export const retreats = (s: Asks, face: number): boolean => Math.abs(wrap(face - s.goes)) > Math.PI / 2;
export const TILT = Math.PI / 4;
