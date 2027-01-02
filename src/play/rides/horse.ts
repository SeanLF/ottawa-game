import * as THREE from "three";
import { json } from "../../base/core/fetch.ts";
import { uni } from "../../base/core/runtime-globals.ts";
import { years } from "../character/current-character.ts";
import type { Drawer } from "../player/bike-rider.ts";
import { type Act, figure } from "../player/figure.ts";
import type { Wheels } from "../player/move.ts";
import { nodded } from "./collision-bounce.ts";
import { GAITS, type Gait, pace, still } from "./gaits.ts";

interface Kind {
  id: string;
  bones: number;
  frames: number;
  acts: Record<Gait, Act>;
}
interface About extends Kind {
  poses: string;
  acts: Record<string, Act>;
  rider: { id: string; poses: string; bones: number };
}
const TAKES = "horse-tricks-2",
  SOFT = 0.18;
export const horse = async (scene: THREE.Scene, row: Wheels): Promise<Drawer> => {
  const { id, poses, bones, frames, acts, rider }: About = await json(`/models/folk/${TAKES}.json`);
  const pair = await Promise.all([
      figure(id, bones, frames, poses),
      figure(rider.id, rider.bones, frames, rider.poses, false, false, false, "ride"),
    ]),
    all = new THREE.Group(),
    up = new THREE.Vector3(0, 1, 0),
    tip = new THREE.Quaternion(),
    ahead = new THREE.Vector3(1, 0, 0),
    side = new THREE.Vector3(0, 0, 1),
    dive = new THREE.Quaternion();
  const long = Object.fromEntries(GAITS.map((g) => [g, acts[g][3]])) as Record<Gait, number>,
    own = still(),
    at = (g: Gait) => (g === "stand" ? (uni.uT.value * acts.stand[2]) % acts.stand[1] : own.stride * acts[g][1]);
  all.name = "horse";
  all.visible = false;
  all.add(...pair.map((f) => f.whole));
  scene.add(all);
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) return;
    pace(own, p.ahead, dt, long);
    const { tip: dip, lift } = nodded(row.knock, p.nod);
    all.scale.setScalar(years().size);
    all.position.set(p.x, p.z + lift, -p.y);
    all.quaternion
      .setFromAxisAngle(up, p.face)
      .multiply(dive.setFromAxisAngle(side, -dip))
      .multiply(tip.setFromAxisAngle(ahead, p.lean * 0.6));
    const take = p.trick?.take,
      act = take && acts[take.name];
    if (act) {
      const k = Math.min(1, take.t / SOFT, (take.seconds - take.t) / SOFT);
      for (const f of pair) f.play(acts[own.now], at(own.now), act, Math.min(act[1] - 1, take.t * act[2]), k);
      return;
    }
    for (const f of pair)
      f.play(acts[own.was], at(own.was), acts[own.now], at(own.now), own.mix * own.mix * (3 - 2 * own.mix));
  };
};
