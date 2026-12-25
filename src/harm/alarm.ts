import * as THREE from "three";
import { me } from "../core";
import { horns } from "../street/horns";
import { type Signals, signals } from "../street/signals";
import { rings, tells } from "./ringing.ts";
import { standing } from "./standing";

const SEEN = 200;
/** The alarms of parked cars: all lamps flash, and the horn sounds until it gives up. Nothing is made before the first one goes off. */
export const alarms = (scene: THREE.Scene) => {
  const noise = horns(), place = new THREE.Matrix4();
  let lamps: Signals | null = null, lit = false, was = 0;
  return (t: number): void => {
    const all = standing().filter((c) => rings(c.rings, t));
    if (!all.length && !lit) { was = t; return; }
    lamps ??= signals(scene);
    lamps.begin();
    for (const c of all) {
      if (Math.hypot(c.x - me.x, c.y - me.y) > SEEN) continue;
      c.yard.cars.getMatrixAt(c.draw, place);
      lamps.hazard(place, c, 0);
      if (tells(c.rings ?? t, was, t)) noise.horn(c, t, (Math.abs(c.x * 7.3 + c.y * 3.1) % 1), false);
    }
    lamps.end();
    lit = all.length > 0;
    was = t;
  };
};
