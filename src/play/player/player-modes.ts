import { cityOf } from "../../base/city-styles/city.ts";
import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { cheat } from "../../base/core/cheat-code.ts";
import { past } from "../../base/core/old-city-check.ts";
import { me } from "../../base/core/runtime-globals.ts";
import { note } from "../../base/core/ui-store.ts";
import { world } from "../../base/core/world-settings.ts";
import { jet, jets } from "../../life/aircraft/parked-aircraft.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import { offered } from "../../place/street/sitting/seat-registry.ts";
import { sky } from "../flying/balloon-controls.ts";
import { jumps, opens } from "../flying/parachute-rules.ts";
import type { arrivals } from "./arrival.ts";
import type { rig } from "./camera-rig.ts";
import type { Vehicle } from "./move.ts";
import type { photography } from "./photo.ts";
import { ROOM, SAYS } from "./player-limits.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import type { seating } from "./seating.ts";

const GIVEN = 90;

interface Needs {
  m: Motion;
  view: ReturnType<typeof rig>;
  camera: Ways["camera"];
  sitting: ReturnType<typeof seating>;
  photo: ReturnType<typeof photography>;
  arriving: ReturnType<typeof arrivals>;
  indoors: () => Inside | null;
  riding: () => Vehicle | null;
  dry: (x: number, y: number) => boolean;
  asked: () => void;
}

export const playerModes = (state: PlayerState, needs: Needs) => {
  const { m, view, camera, sitting, photo, arriving, indoors, riding, dry, asked } = needs;
  let knows = false;
  const lensed = (): void => {
    const on = world.get().camera === "photo";
    if (on === (photo.left !== null) || state.eye === null) return;
    if (on) {
      if (indoors()) {
        world.set({ camera: "eyes" });
        return;
      }
      sitting.rise();
      photo.begin(camera.position, state.eye, state.hop, () => {
        state.trip = null;
        state.hop = state.fall = 0;
      });
    } else photo.end();
    m.vx = m.vy = m.lean = m.down = m.jolt = m.drift = m.due = 0;
    state.wrote = me.look;
    view.jump();
  };
  const seated = (): void => {
    const { fly, style } = world.get();
    if (!jet.now && fly === "jet") {
      if (cheat.on && sky.asks === "up" && !photo.left && !indoors()) {
        sky.asks = null;
        me.lift = Math.max(me.lift, GIVEN);
        jets.given(me.look, me.lift);
      } else world.set({ fly: "arms" });
    }
    if (!jet.now || photo.left) return;
    if (fly === "jet") sky.asks = null;
    if (
      fly === "jet" &&
      !riding() &&
      !indoors() &&
      !state.trip &&
      !sitting.now &&
      !state.fling &&
      cityOf(style).engines
    )
      return;
    jets.drops(dry);
    state.aloft = state.flying = me.lift > ROOM;
  };
  const tells = (): void => {
    const up = jet.now ? !jet.run.down : state.flying;
    if (!up) {
      knows = false;
      return;
    }
    if (knows || photo.left || state.drop || me.lift < opens.high * 1.5 || !jumps(world.get().fly, past())) return;
    knows = true;
    note({ symbol: "figure.fall", says: "Jump out", action: "arms" }, SAYS);
  };
  return (): void => {
    lensed();
    seated();
    tells();
    if (sitting.now && (state.trip || state.fling)) sitting.clear();
    if (sitting.now && (sky.asks || riding())) sitting.rise();
    offered.carried = sitting.now?.seat.on !== undefined;
    if (sky.asks) asked();
    arriving.step(me.x, me.y, state.trip !== null);
  };
};
