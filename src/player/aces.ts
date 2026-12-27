import { input } from "../core/controls";
import { FIGHTER } from "../planes/hull.ts";
import { jet } from "../planes/jet";
import { type Asks, over, tapped, type Taps } from "../planes/stunts.ts";

/** What may be open while the button for the brake is his: nothing that uses it itself. */
const BESIDE = new Set(["riding", "newer", "dogfight"]),
  KEY = "aerobatics",
  LOW = 120,
  /** Up there he is told once, for so many seconds. */ LASTS = 9,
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
  /** The throttle, while he pulls with the stick that is the throttle as well. */ ahead: number | null;
}
export const NONE: Hands = { pull: 0, roll: 0, brake: false, ahead: null };
export const aces = {
  /** The stick, the look and the trigger of this moment. With keys he pulls only up high, for near the ground the same key slows him down to land. */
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
  /** The hop button with the stick to one side, as with every other trick. Only on a controller: on the keys it is the one that climbs. */
  hops: (side: number): boolean => {
    if (!flying() || input.device() !== "pad" || Math.abs(side) < SIDE) return false;
    rolls = side > 0 ? 1 : -1;
    return true;
  },
  /** The first time he is up there he reads what it can do. */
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
      } catch {
        /* he reads it again next time */
      }
      return null;
    }
    return [
      { action: "walk", says: "Hold back for a loop, twice to one side to roll" },
      { action: "airbrake", says: "Brake" },
    ];
  },
};
