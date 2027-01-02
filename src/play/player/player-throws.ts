import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { tumbling } from "../../life/physics/city-physics-bridge.ts";
import { scene } from "../../life/physics/fallen-bodies.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { young } from "../character/current-character.ts";
import { rumble } from "./haptics.ts";
import type { Vehicle } from "./move.ts";
import type { photography } from "./photo.ts";
import { LOW } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { seating } from "./seating.ts";
import { shoved, type Twist } from "./shoved.ts";
import { small } from "./shrink-state.ts";
import { thrown } from "./tumble.ts";

const TRIPS = 0.18;

interface Needs {
  m: Motion;
  twist: Twist;
  photo: ReturnType<typeof photography>;
  sitting: ReturnType<typeof seating>;
  riding: () => Vehicle | null;
  indoors: () => Inside | null;
}

export const playerThrows = (state: PlayerState, needs: Needs) => {
  const { m, twist, photo, sitting, riding, indoors } = needs;
  const pushed = (vx: number, vy: number, spin: number): void => {
    if (!riding()) return;
    const much = Math.hypot(vx, vy);
    shoved(m, twist, { vx, vy, spin });
    m.jolt = Math.max(m.jolt, Math.min(0.45, much / 14));
    rumble("post", Math.min(1, 0.2 + much / 6), Math.min(1, much / 5), 120);
  };
  const throws = (sx: number, sy: number, up: number, lies?: number, shaped = false, trips = false): boolean => {
    if (young()) {
      if (photo.left || riding()) return false;
      small.sat ??= 0;
      state.trip = null;
      state.hop = state.leap = 0;
      m.vx = m.vy = 0;
      return true;
    }
    const again = lies !== undefined && state.fling?.up === true;
    if (lies !== undefined && state.fling && !again) {
      state.fling.lies = lies;
      return true;
    }
    if (photo.left || (state.fling && !again) || riding() || (lies === undefined && me.lift > LOW)) return false;
    sitting.rise();
    state.trip = null;
    state.fling = {
      ...thrown(sx, sy, lies),
      ...(!indoors() && {
        thrown: {
          speed: trips ? scene(sx, sy) : scene(m.vx, m.vy),
          ...(shaped
            ? {}
            : { blow: { way: trips ? scene(sx * TRIPS, sy * TRIPS, up) : scene(sx, sy, up * 0.5), high: 1 } }),
        },
      }),
    };
    if (!again) tumbling.his.ends();
    state.aloft = state.flying = false;
    m.vx = sx;
    m.vy = sy;
    state.hop = Math.max(state.hop, 0.01);
    state.leap = up;
    rumble("tip", 1, 1, 380);
    return true;
  };
  return { pushed, throws };
};
