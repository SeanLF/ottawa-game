import * as THREE from "three";
import { uni } from "../core";
import type { Drawer } from "../player/cycle";
import { type Act, figure } from "../player/figure";
import type { Wheels } from "../player/move.ts";
import { nodded } from "./knock.ts";
import { type Gait, GAITS, pace, still } from "./gaits.ts";

interface Kind { id: string; bones: number; frames: number; acts: Record<Gait, Act> }
interface About extends Kind { rider: { id: string; poses: string; bones: number } }
export const horse = async (scene: THREE.Scene, row: Wheels): Promise<Drawer> => {
  const { id, bones, frames, acts, rider }: About = await fetch("/models/folk/horse.json").then((r) => { if (!r.ok) throw new Error(`horse.json ${r.status}`); return r.json(); });
  const floor = { value: 0 }, pair = await Promise.all([figure(id, bones, frames, floor), figure(rider.id, rider.bones, frames, floor, rider.poses)]), all = new THREE.Group(), up = new THREE.Vector3(0, 1, 0), tip = new THREE.Quaternion(), ahead = new THREE.Vector3(1, 0, 0), side = new THREE.Vector3(0, 0, 1), dive = new THREE.Quaternion();
  const long = Object.fromEntries(GAITS.map((g) => [g, acts[g][3]])) as Record<Gait, number>, own = still(), at = (g: Gait) => g === "stand" ? uni.uT.value * acts.stand[2] % acts.stand[1] : own.stride * acts[g][1];
  all.name = "horse";
  all.visible = false;
  all.add(...pair.map((f) => f.whole));
  scene.add(all);
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) return;
    pace(own, p.ahead, dt, long);
    floor.value = p.z;
    const { tip: dip, lift } = nodded(row.knock, p.nod);
    all.position.set(p.x, p.z + lift, -p.y);
    all.quaternion.setFromAxisAngle(up, p.face).multiply(dive.setFromAxisAngle(side, -dip)).multiply(tip.setFromAxisAngle(ahead, p.lean * 0.6));
    for (const f of pair) f.play(acts[own.was], at(own.was), acts[own.now], at(own.now), own.mix * own.mix * (3 - 2 * own.mix));
  };
};
