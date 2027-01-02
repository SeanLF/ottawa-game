import { meant } from "../../base/controls/toggle-or-hold.ts";
import { idle, whipped } from "../rides/dogsled-urging.ts";
import type { Trick } from "../tricks/rules.ts";
import type { Wish } from "./move.ts";
import { geared, type Steers } from "./throttle-mapping.ts";
import rows from "./vehicle-input.json" with { type: "json" };

type Trigger = "drives" | "flies";

interface Sample {
  walk: readonly [number, number];
  look: readonly [number, number];
  hurry: boolean;
  up: number;
}

interface Mode {
  pad: boolean;
  steers: Steers;
  means: Trigger;
  lift: number;
}

export const pilot = () => {
  let trigger: Trigger | null = null,
    whip = idle;
  return (driven: Sample, canWhip: boolean, dt: number, mode: () => Mode) => {
    whip = canWhip ? whipped(whip, driven.walk[1], dt) : idle;
    const {
        walk: [side, pushed],
        look: [lookX, lookY],
        hurry: runs,
      } = driven,
      { pad, steers, means, lift } = mode();
    trigger = meant(trigger, Math.abs(driven.up) > rows.trigger, means);
    const heldTrigger = trigger === null || trigger === means ? driven.up : 0,
      {
        ahead,
        up,
        hurry: gas,
      } = pad ? geared(steers, pushed, heldTrigger, lift) : { ahead: pushed, up: heldTrigger, hurry: false };
    return { pad, side, pushed, lookX, lookY, heldTrigger, ahead, up, hurry: runs || whip.on || gas };
  };
};

type Steering = ReturnType<ReturnType<typeof pilot>>;
type Wheel = Pick<NonNullable<Trick["holds"]>, "front" | "brakes">;

interface ControlState {
  helpless: boolean;
  drives: boolean;
  wheel?: Wheel;
}

interface Controls {
  hand: () => number;
  side: (trick: boolean) => number;
  look: () => number;
}

const pedals = (ahead: number, up: number, triggerThrottle: boolean) => ({
  go: Math.min(1, Math.max(0, ahead, triggerThrottle ? up : 0)),
  brake: Math.min(1, Math.max(0, -ahead, -up)),
});

export const wished = (
  { ahead, up, hurry, pad }: Steering,
  { helpless, drives, wheel }: ControlState,
  controls: Controls,
): Wish => {
  if (helpless) return { hand: false, ahead: 0, side: 0, go: 0, brake: 0, hurry: false, look: controls.look() };
  if (wheel)
    return {
      hand: false,
      ahead: 0,
      side: controls.side(true),
      go: wheel.front ? 0 : rows.trickThrottle,
      brake: wheel.brakes ?? 0,
      hurry,
      look: controls.look(),
    };
  return {
    hand: drives && controls.hand() > rows.hand,
    ahead,
    side: controls.side(false),
    ...pedals(ahead, up, !drives || pad),
    hurry,
    look: controls.look(),
  };
};
