import * as THREE from "three";
import { me } from "../../base/core/runtime-globals.ts";
import { recorded } from "../../base/sound/sample-events.ts";
import { sounds } from "../../base/sound/synth.ts";
import { horns } from "../../place/street/street-life/horns.ts";
import { type Signals, signals } from "../../place/street/street-life/vehicle-lights.ts";
import { rings, tells } from "./alarm-timing.ts";
import { shards } from "./dents-and-panes.ts";
import { standing } from "./parked-damage.ts";

const SEEN = 200;
export const alarms = (scene: THREE.Scene) => {
  const noise = horns(),
    kept = recorded(sounds()),
    place = new THREE.Matrix4();
  let lamps: Signals | null = null,
    lit = false,
    was = 0;
  kept.wants("glass");
  return (t: number): void => {
    for (const at of shards.splice(0))
      kept.say(
        "glass",
        at
          ? {
              left: Math.sin(Math.atan2(at.y - me.y, at.x - me.x) - me.look),
              far: Math.hypot(at.x - me.x, at.y - me.y),
            }
          : undefined,
      );
    const all = standing().filter((c) => rings(c.rings, t));
    if (!all.length && !lit) {
      was = t;
      return;
    }
    lamps ??= signals(scene);
    lamps.begin();
    for (const c of all) {
      if (Math.hypot(c.x - me.x, c.y - me.y) > SEEN) continue;
      c.yard.cars.getMatrixAt(c.draw, place);
      lamps.hazard(place, c, 0);
      if (tells(c.rings ?? t, was, t)) noise.horn(c, t, Math.abs(c.x * 7.3 + c.y * 3.1) % 1, false);
    }
    lamps.end();
    lit = all.length > 0;
    was = t;
  };
};
