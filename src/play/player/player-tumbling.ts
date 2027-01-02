import type { Motion } from "../../base/contracts/vehicle-motion.ts";
import { me, wrap } from "../../base/core/runtime-globals.ts";
import { world } from "../../base/core/world-settings.ts";
import { tumbling } from "../../life/physics/city-physics-bridge.ts";
import type { Lying } from "../../life/physics/player-ragdoll.ts";
import { years } from "../character/current-character.ts";
import type { PlayerState } from "./player-state.ts";
import type { Ways } from "./player-surroundings.ts";
import { since as rising, type Tumble, tumbles } from "./tumble.ts";

const COMES = { soon: 3, most: 1.8, after: 0.4 };

interface Needs {
  m: Motion;
  ways: Ways;
  rest: () => number;
  drowned: (x: number, y: number) => boolean;
  surface: (x: number, y: number, z: number) => number;
}

export const playerTumbling = (state: PlayerState, needs: Needs) => {
  const { m, ways, rest, drowned, surface } = needs;
  const { solid } = ways.land;
  const getsUp = (f: Tumble, body: Lying, dt: number): void => {
    const age = rising(f);
    if (age === null) return;
    if (!f.up && drowned(body.hips.x, body.hips.y)) {
      f.up = true;
      f.rises = 0;
      return;
    }
    if (!f.up) {
      f.up = true;
      f.rises = tumbling.his.rises({
        ...(years().old ? { manner: "old", rate: 1.25 } : f.hard ? { rate: 1.4 } : { manner: "quick", rate: 1.2 }),
        level: (x, y, z) => {
          const to = surface(x, y, z + 0.6);
          return Math.abs(to - z) < 0.6 ? to : z;
        },
        free: (x, y) => !solid(x, y) && !drowned(x, y),
      });
      m.face = body.face;
    }
    tumbling.his.risen(age);
    if (world.get().camera !== "shoulder") {
      const more = wrap(body.face - me.look),
        most = COMES.most * Math.min(1, age / COMES.after) * dt;
      me.look = wrap(me.look + Math.max(-most, Math.min(most, more * (1 - Math.exp(-COMES.soon * dt)))));
    }
  };
  const tumblesAlong = (dt: number): void => {
    if (!state.fling) return;
    const body = state.fling.thrown ? tumbling.his.now() : null;
    if (body) state.hop = state.leap = 0;
    if (!tumbles(state.fling, body ? body.falls : state.hop > 0 || me.lift > rest() + 0.1, dt)) {
      state.fling = null;
      tumbling.his.ends();
    } else if (body && !body.falls) getsUp(state.fling, body, dt);
    m.vx = body && dt ? (body.hips.x - me.x) / dt : (state.fling?.vx ?? 0);
    m.vy = body && dt ? (body.hips.y - me.y) / dt : (state.fling?.vy ?? 0);
  };
  return tumblesAlong;
};
