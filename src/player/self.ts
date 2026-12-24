import * as THREE from "three";
import { drawers } from "../rides";
import { about } from "../rides/board";
import type { Drawer } from "./cycle";
import { type Act, figure } from "./figure";
import { gait, type Name, pace } from "./gait.ts";
import { rows, type Vehicle } from "./move.ts";
import type { Player } from "./player";

const NEAR = 1.0, NOD = 16;
export const self = async (scene: THREE.Scene, player: Player) => {
  const { id, bones, frames, acts: table } = await about(), floor = { value: 0 }, me = await figure(id, bones, frames, floor), all = me.whole, g = gait(), acts = table as Record<Name, Act>, up = new THREE.Vector3(0, 1, 0), made = new Map<Vehicle, Drawer | null>();
  let nod = 0;
  const fetched = (ride: Vehicle): Drawer | null => {
    const { draw } = rows[ride];
    if (!made.has(ride)) { made.set(ride, null); (drawers[draw]?.(scene, rows[ride]) ?? Promise.reject(new Error(`nobody draws ${draw}`))).then((d) => made.set(ride, d)).catch((e) => { console.warn(`no ${ride}`, String(e)); }); }
    return made.get(ride) ?? null;
  };
  all.name = "me";
  all.visible = false;
  scene.add(all);
  return (dt: number, outside: boolean): void => {
    const now = player.pose();
    nod += (now.jolt - nod) * (1 - Math.exp(-NOD * dt));
    const p = { ...now, nod }, seen = outside && p.known && p.far > NEAR, drawn = p.ride ? fetched(p.ride) : null;
    for (const [ride, draw] of made) draw?.(dt, seen && p.ride === ride ? p : null);
    all.visible = seen && !drawn;
    pace(g, acts, p.speed, p.high || p.ride !== null, dt);
    if (!all.visible) return;
    floor.value = p.z;
    all.position.set(p.x, p.z, -p.y);
    all.quaternion.setFromAxisAngle(up, p.face + Math.PI / 2);
    me.play(acts[g.now], g.at[g.now], acts[g.old], g.at[g.old], g.mix * g.mix * (3 - 2 * g.mix));
  };
};
