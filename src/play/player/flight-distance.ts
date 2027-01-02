import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { borrows, flight, passing } from "../../base/drawing/view-distance.ts";
import { spare } from "../../base/quality/settings.ts";
import { jet } from "../../life/aircraft/parked-aircraft.ts";
import type { PlayerState } from "./player-state.ts";

export const widensView = (state: PlayerState, m: Motion): void => {
  const pace0 = jet.now ? jet.run.v : Math.hypot(m.vx, m.vy),
    airborne = jet.now ? !jet.run.down : spare && state.aloft;
  Object.assign(flight, {
    far: airborne && borrows(pace0, me.lift),
    swift: airborne && passing(pace0, me.lift, spare ? "handheld" : "strong"),
  });
};
