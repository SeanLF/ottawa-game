import { heard } from "../../base/core/hearing.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import type { Ride } from "../../life/traffic/ride.ts";
import { clops } from "../../place/buildings/old-town/hoof-sounds.ts";
import { taken, worn } from "../player/current-vehicle.ts";
import type { guards } from "./guards.ts";
import type { wanted } from "./law-enforcement.ts";
import type { Turn } from "./police-frame.ts";
import type { TheftState } from "./theft-state.ts";
import type { Site } from "./theft-types.ts";
import type { Spot } from "./vehicle-theft.ts";

interface Needs {
  site: Site;
  stock: () => void;
  posts: ReturnType<typeof guards>;
  did: (...deed: Parameters<ReturnType<typeof wanted>["did"]>) => void;
}

export const streetRound = (state: TheftState, { site, stock, posts, did }: Needs) => {
  const hoofs: Ride[] = [];
  const beat = (at: Spot, lasts: number): void => state.sound.hooves(heard(at, me), lasts);
  return {
    tends: ({ out }: Turn): void => {
      if (!out) return;
      stock();
      posts.step(did);
      if (past()) clops(site.rolling(), beat);
    },
    drivesWagon: ({ pose }: Turn): void => {
      if (pose.ride === "carriage" && !past()) {
        state.wagon = null;
        taken.now = null;
        worn.now = 0;
        world.set({ ride: "walk" });
      }
      if (state.wagon) {
        state.wagon.v = Math.abs(pose.ahead);
        hoofs[0] = state.wagon;
        clops(hoofs, beat);
      }
    },
  };
};
