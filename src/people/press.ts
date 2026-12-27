import { wrap } from "./gaze.ts";
import type { Hold } from "./holds.ts";

const arms: Hold["arms"] = {
  r: [
    [-0.1, -0.07, 0.45],
    [0.55, -0.28, 0.78],
    [0.75, 0.46, -0.46],
  ],
};
/** A reporter holds a microphone out to the one before him, and walks backwards so that he sees him. */
export const ASKS: Record<string, Hold & { turned?: boolean }> = {
  asks: { base: "walk", arms, turned: true },
  "asks-stand": { base: "stand", most: 24, arms },
};
/** Who goes backwards with this movement. He walks before the one he belongs to and faces him. */
export const backwards = (act: string): boolean => ASKS[act]?.turned === true;
/** What a reporter remembers: whether he is before the one he asks, and which way his feet take him, whatever way he faces. */
export interface Asks {
  ahead: boolean;
  goes: number;
}
const AHEAD = [0.2, 0.8],
  BENDS = 0.35,
  TURNS = 3.2;
/** How fast he hurries past somebody who has turned back and left him behind. */
export const HURRY = 1.5;
/** Which way he faces next. Before the one he asks he turns round to him and goes backwards; left behind he faces ahead like anybody else, until he is before him again. `along` is how far he is before him. */
export const facesHim = (s: Asks, face: number, along: number, toHim: number, dt: number): number => {
  s.ahead = along > (s.ahead ? AHEAD[0] : AHEAD[1]);
  const wish = s.ahead ? s.goes + Math.PI + Math.max(-BENDS, Math.min(BENDS, wrap(toHim - s.goes - Math.PI))) : s.goes;
  return wrap(face + Math.max(-TURNS * dt, Math.min(TURNS * dt, wrap(wish - face))));
};
/** Whether his feet go backwards just now. */
export const retreats = (s: Asks, face: number): boolean => Math.abs(wrap(face - s.goes)) > Math.PI / 2;
/** The way a microphone points from the hand: up and ahead. */
export const TILT = Math.PI / 4;
