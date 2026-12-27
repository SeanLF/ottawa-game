import { input } from "../core/controls";
import { me } from "../core/core";
import { happen } from "../core/happens.ts";
import { world } from "../core/world";
import type { Contact } from "./contact.ts";

export type Cause = Contact["cause"] | "landing" | "jump" | "tip" | "shot" | "hit" | "bite" | "wind";
const GAP = 140,
  KEPT = 10,
  QUIET = 420;
let last = 0;
/** The last rumbles that went out, the newest first, for the statistics and the report. */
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
/** Something that goes on, such as the wind, felt under everything else: a real knock always goes before it. */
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
/** Shakes the controller in his hands, no other one, and remembers why. */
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
