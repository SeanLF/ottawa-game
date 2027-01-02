import { input } from "../../base/core/controls.ts";
import { happen } from "../../base/core/game-events.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import type { Contact } from "./contact.ts";

export type Cause = Contact["cause"] | "landing" | "jump" | "tip" | "shot" | "hit" | "bite" | "wind";
const GAP = 140,
  KEPT = 10,
  QUIET = 420;
let last = 0;
export const felt: { cause: Cause; at: number; x: number; y: number; lift: number; strong: number }[] = [];
const keep = (cause: Cause, strong: number): void => {
  felt.unshift({
    cause,
    at: performance.now(),
    x: Math.round(me.x),
    y: Math.round(me.y),
    lift: +me.lift.toFixed(1),
    strong: +Math.min(1, strong).toFixed(2),
  });
  felt.length = Math.min(felt.length, KEPT);
};
export const purr = (strong: number, weak: number, duration: number): void => {
  const motor = input.holder()?.vibrationActuator;
  if (!motor || !world.get().vibration || document.hidden || performance.now() - last <= QUIET) return;
  if (felt[0]?.cause === "wind") felt.shift();
  keep("wind", strong);
  motor
    .playEffect("dual-rumble", {
      startDelay: 0,
      duration,
      strongMagnitude: Math.min(1, strong),
      weakMagnitude: Math.min(1, weak),
    })
    .catch(() => {});
};
const still = (): void => {
  void input
    .holder()
    ?.vibrationActuator?.reset()
    .catch(() => {});
};
addEventListener("pagehide", still);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) still();
});
export const rumble = (cause: Cause, strong: number, weak: number, duration: number): void => {
  happen("felt", cause, Math.min(1, strong));
  const now = performance.now(),
    motor = input.holder()?.vibrationActuator;
  if (!motor || !world.get().vibration || now - last < GAP) return;
  last = now;
  keep(cause, strong);
  motor
    .playEffect("dual-rumble", {
      startDelay: 0,
      duration,
      strongMagnitude: Math.min(1, strong),
      weakMagnitude: Math.min(1, weak),
    })
    .catch(() => {});
};
