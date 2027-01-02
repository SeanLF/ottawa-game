import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { happen, WHAT } from "../../base/core/game-events.ts";
import { me, uni } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { health } from "../police/health.ts";
import type { Shot } from "./camera-rig.ts";
import type { Smash } from "./camera-subject.ts";
import { bumped, type Held } from "./contact.ts";
import { batter, taken, wears } from "./current-vehicle.ts";
import { rumble } from "./haptics.ts";
import { hold } from "./held-item.ts";
import type { Vehicle, Wheels } from "./move.ts";
import { brow, KNOCKS } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Stride } from "./stride.ts";

interface Needs {
  m: Motion;
  own: (ride: Vehicle) => Wheels;
  riding: () => Vehicle | null;
  shotOf: (ride: Vehicle) => Shot;
  pains: (kind: "landing" | "crash", much: number) => void;
}

export const playerImpacts = (state: PlayerState, needs: Needs) => {
  const { m, own, riding, shotOf, pains } = needs;
  let against: Held[] = [];
  let smash: Smash | null = null;
  const dwells = () => (smash && !riding() && uni.uT.value - smash.t < health.smash.watches ? smash : null);
  const feels = ({ ride, x0, y0 }: Stride): void => {
    const { held, felt } = bumped(against, state.touches, me, performance.now() / 1000);
    against = held;
    const { ride: rides } = world.get(),
      under = rides === "walk" ? null : rides,
      model = under && own(under).engine && (taken.now?.ride === under ? taken.now.model : own(under).model);
    wears(under);
    hold.mount = ride ? { ride, face: m.face, speed: Math.hypot(m.vx, m.vy) } : null;
    if (felt && model) batter(model, m.face, felt);
    if (felt?.what) {
      const what = felt.what,
        onWheels = WHAT.bumped.kinds.find((kind) => kind === what);
      if (onWheels) happen("bumped", onWheels, felt.into);
    }
    if (ride && felt && felt.into > health.smash.from)
      smash = {
        t: uni.uT.value,
        x: x0,
        y: y0,
        z: (state.eye ?? 0) + brow() + me.lift + own(ride).hover,
        tilt: me.tilt,
        shot: shotOf(ride),
      };
    if (felt) {
      rumble(felt.cause, felt.into / 12, felt.into / 6, 110);
      if (felt.into > KNOCKS) pains("crash", felt.into);
    }
  };
  return { dwells, feels };
};
