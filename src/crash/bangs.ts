import { sounds } from "../games/sounds";
import { recorded } from "../sound/recorded";

const { say } = recorded(sounds()),
  LOUD = 7;
/** Two cars of the street hit each other, at this speed. */
export const bangs = (where: { left: number; far: number }, into: number): void => {
  say(into > LOUD ? "crash" : "dent", where, { much: Math.min(1, 0.3 + into / 12) });
};
