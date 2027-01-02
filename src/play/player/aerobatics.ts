import { input } from "../../base/core/controls.ts";
import { type Asks, over, type Taps, tapped } from "../../life/aircraft/aerobatics.ts";
import { FIGHTER } from "../../life/aircraft/helicopter-kinds.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";

const BESIDE = new Set(["riding", "newer", "dogfight"]),
  KEY = "aerobatics",
  LOW = 120,
  LASTS = 9,
  BACK = 0.35,
  LIMIT = 1.2,
  STEEP = 0.95,
  UP = 0.6,
  SIDE = 0.4;
let taps: Taps = { on: 0, last: 0, at: -9 },
  brakes = false,
  rolls: Asks["roll"] = 0,
  looks = false,
  since: number | null = null,
  told = false;
try {
  told = localStorage.getItem(KEY) === "1";
} catch {
  told = true;
}
input.on("airbrake", () => {
  if (!flying()) return false;
  brakes = true;
  return true;
});
const flying = (): boolean => jet.now?.kind === FIGHTER && !jet.run.down;
export interface Hands extends Asks {
  ahead: number | null;
}
export const NONE: Hands = { pull: 0, roll: 0, brake: false, ahead: null };
export const aces = {
  hands: ({
    side,
    along,
    look,
    trigger,
    tilt,
    lift,
    t,
  }: {
    side: number;
    along: number;
    look: number;
    trigger: number;
    tilt: number;
    lift: number;
    t: number;
  }): Hands => {
    const mine = jet.now?.kind === FIGHTER,
      on = mine && input.layers.every((l) => l === "fighter" || BESIDE.has(l)),
      pad = input.device() === "pad";
    input.layer("fighter", on);
    if (!flying()) {
      brakes = looks = false;
      rolls = 0;
      return NONE;
    }
    const next = tapped(taps, side, t),
      brake = brakes,
      roll = next.roll || rolls;
    taps = next.taps;
    brakes = false;
    rolls = 0;
    looks = look > UP && (looks || (tilt > LIMIT && jet.run.pitch > STEEP));
    const back = along < -BACK && (pad || lift > LOW || over(jet.run)) ? -along : 0;
    return {
      pull: Math.max(back, looks ? 1 : 0),
      roll,
      brake,
      ahead: back ? (pad ? Math.max(-1, Math.min(1, trigger)) : 0) : null,
    };
  },
  hops: (side: number): boolean => {
    if (!flying() || input.device() !== "pad" || Math.abs(side) < SIDE) return false;
    rolls = side > 0 ? 1 : -1;
    return true;
  },
  hint: (t: number, lift: number): { action: string; says: string }[] | null => {
    if (told) return null;
    if (!flying() || lift < LOW * 1.5) {
      since = null;
      return null;
    }
    since ??= t;
    if (t - since > LASTS) {
      told = true;
      try {
        localStorage.setItem(KEY, "1");
      } catch {}
      return null;
    }
    return [
      { action: "walk", says: "Hold back for a loop, twice to one side to roll" },
      { action: "airbrake", says: "Brake" },
    ];
  },
};
