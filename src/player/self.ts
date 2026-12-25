import * as THREE from "three";
import { drawers as flights } from "../fly";
import { type Fly, flyers } from "../fly/flight.ts";
import { drawers } from "../rides";
import { about } from "../rides/board";
import type { Drawer } from "./cycle";
import { type Act, figure } from "./figure";
import { gait, type Name, pace } from "./gait.ts";
import { rows, type Vehicle } from "./move.ts";
import { me as body } from "../core";
import { hold } from "./hold";
import { type Mount, nameOf, taken } from "./taken.ts";
import type { Player } from "./player";

const NEAR = 1.0, NOD = 16, FLAT = 1.5, THICK = 0.16;
export const self = async (scene: THREE.Scene, player: Player) => {
  const { id, bones, frames, acts: table } = await about(), floor = { value: 0 }, me = await figure(id, bones, frames, floor), all = me.whole, g = gait(), acts = table as Record<Name, Act>, up = new THREE.Vector3(0, 1, 0), over = new THREE.Quaternion(), across = new THREE.Vector3(), made = new Map<string, Drawer | null>();
  let nod = 0, faces = 0;
  const fetched = (ride: Vehicle, other: Mount | null): Drawer | null => {
    const { draw } = rows[ride], name = other ? nameOf(other) : ride;
    if (!made.has(name)) { made.set(name, null); (drawers[draw]?.(scene, other ? { ...rows[ride], model: other.model } : rows[ride]) ?? Promise.reject(new Error(`nobody draws ${draw}`))).then((d) => made.set(name, d)).catch((e) => { console.warn(`no ${name}`, String(e)); }); }
    return made.get(name) ?? null;
  };
  const flew = (fly: Fly): Drawer | null => {
    const name = `fly ${fly}`;
    if (!made.has(name)) { made.set(name, null); flights[fly](scene, flyers[fly]).then((d) => made.set(name, d)).catch((e) => { console.warn(`no ${name}`, String(e)); }); }
    return made.get(name) ?? null;
  };
  all.name = "me";
  all.visible = false;
  scene.add(all);
  return (dt: number, outside: boolean): void => {
    const now = player.pose();
    nod += (now.jolt - nod) * (1 - Math.exp(-NOD * dt));
    const p = { ...now, nod }, seen = outside && p.known && p.far > NEAR, other = taken.now?.ride === p.ride ? taken.now : null, drawn = p.ride ? fetched(p.ride, other) : p.fly ? flew(p.fly) : null;
    if (taken.near) fetched(taken.near.ride, taken.near);
    for (const draw of made.values()) draw?.(dt, seen && draw === drawn ? { ...p, paint: other?.paint } : null);
    const held = p.ride ? null : hold.now, whole = held?.figure.whole ?? all, shown = seen && !drawn;
    all.visible = shown && !held;
    if (hold.now) { hold.now.figure.whole.visible = shown && held !== null; if (!shown || !held) hold.now.carry(0); }
    pace(g, acts, p.speed, p.high || p.ride !== null, dt);
    const turned = (held?.aims() ? body.look : p.face) - faces;
    faces += Math.atan2(Math.sin(turned), Math.cos(turned)) * (held ? 1 - Math.exp(-14 * dt) : 1);
    if (!shown) return;
    (held?.floor ?? floor).value = p.z;
    whole.position.set(p.x, p.z, -p.y);
    whole.quaternion.setFromAxisAngle(up, faces + Math.PI / 2);
    if (p.flat) {
      /** His head goes where he flies, so he turns over about the line across that way. */
      whole.quaternion.premultiply(over.setFromAxisAngle(across.set(Math.sin(p.way), 0, Math.cos(p.way)), -p.flat * FLAT));
      whole.position.y += p.flat * THICK;
      (held?.figure ?? me).play(acts.run, acts.run[1] * 0.3, acts.stand, g.at.stand, 1 - 0.75 * p.flat);
    } else (held?.figure ?? me).play(acts[g.now], g.at[g.now], acts[g.old], g.at[g.old], g.mix * g.mix * (3 - 2 * g.mix));
    held?.carry(acts[g.now][0] + (Math.floor(g.at[g.now]) % acts[g.now][1]));
  };
};
