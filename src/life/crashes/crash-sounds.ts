import { recorded } from "../../base/sound/sample-events.ts";
import { sounds } from "../../base/sound/synth.ts";

const { say } = recorded(sounds()),
  LOUD = 7;
export const bangs = (where: { left: number; far: number }, into: number): void => {
  say(into > LOUD ? "crash" : "dent", where, { much: Math.min(1, 0.3 + into / 12) });
};
