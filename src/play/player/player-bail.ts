import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { KINDS as JETS } from "../../life/aircraft/helicopter-kinds.ts";
import { jet, jets } from "../../life/aircraft/parked-aircraft.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { jumps, opens } from "../flying/parachute-rules.ts";
import { rumble } from "./haptics.ts";
import type { Vehicle } from "./move.ts";
import type { photography } from "./photo.ts";
import { SAYS } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import type { seating } from "./seating.ts";

const PUSHED = 6,
  BELOW = 2,
  SMALL = { kind: 2, coat: 0.2 };

interface Needs {
  m: Motion;
  ways: Ways;
  photo: ReturnType<typeof photography>;
  sitting: ReturnType<typeof seating>;
  riding: () => Vehicle | null;
  indoors: () => Inside | null;
  rest: () => number;
  plunges: () => void;
}

export const playerBail = (state: PlayerState, needs: Needs) => {
  const { m, ways, photo, sitting, riding, indoors, rest, plunges } = needs;
  const { height, roof } = ways.land;
  const bail = (): boolean => {
    const { fly } = world.get(),
      own = jet.now;
    if (
      photo.left ||
      state.trip ||
      state.drop ||
      sitting.now ||
      state.fling ||
      riding() ||
      indoors() ||
      !(own ? !jet.run.down : state.flying) ||
      !jumps(fly, past())
    )
      return false;
    if (me.lift - rest() < opens.least) {
      note({ symbol: "", says: "Too low to jump" }, SAYS);
      return true;
    }
    const z = (state.eye ?? 0) + me.lift,
      craft = own ?? (fly === "plane" ? SMALL : null),
      v = Math.hypot(m.vx, m.vy),
      way = m.face;
    state.fall = Math.min(0, own ? jet.run.up : state.rise) - PUSHED;
    if (craft) {
      const [ahead, aside] = JETS[craft.kind].door;
      jets.flees(
        { x: me.x, y: me.y, z, v: own ? jet.run.v : v, face: way, pitch: own ? jet.run.pitch : 0, bank: m.lean },
        craft,
        (x, y) => {
          const r = roof(x, y),
            g = height(x, y);
          return g === null ? null : g + Math.max(0, r);
        },
      );
      me.x += Math.cos(way) * ahead - Math.sin(way) * (aside + 1);
      me.y += Math.sin(way) * ahead + Math.cos(way) * (aside + 1);
      me.lift -= BELOW;
    }
    if (!past()) world.set({ fly: "arms" });
    plunges();
    rumble("wind", 0.7, 0.5, 260);
    return true;
  };
  return bail;
};
