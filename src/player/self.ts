import * as THREE from "three";
import { drawers as flights } from "../fly";
import { air } from "../fly/air";
import { type Fly, flyers } from "../fly/flight.ts";
import { drawers } from "../rides";
import { about } from "../rides/board";
import type { Drawer } from "./cycle";
import { type Act, figure } from "./figure";
import { gait, type Name, pace } from "./gait.ts";
import { rows, type Vehicle } from "./move.ts";
import { me as body } from "../core";
import { hold } from "./hold";
import { jet } from "../planes/jet";
import { type Jumper, jumper, type Jumps } from "./jumper.ts";
import { type Mount, nameOf, taken } from "./taken.ts";
import type { Player } from "./player";
import { sits } from "./sits";
import { offered } from "../seats/places.ts";
import { feet as soles } from "../sound/steps.ts";

const WARMS = 3, DEEP = 400, SOON = 4, NEAR = 1.0, NOD = 16, FLAT = 1.5, THICK = 0.16;
const get = async (file: string): Promise<Response> => { const r = await fetch(`/models/folk/${file}`); if (!r.ok) throw new Error(`${file} ${r.status}`); return r; };
const half = (file: string): Promise<Uint16Array> => get(file).then((r) => r.arrayBuffer()).then((b) => new Uint16Array(b));
const jumps = async (): Promise<Jumper> => { const [about, own, walks] = await Promise.all([get("me-jumps-1.json").then((r) => r.json() as Promise<Jumps>), half("me-jumps-1.bones"), half("me.bones")]); return jumper(about, own, walks); };
export const self = async (scene: THREE.Scene, player: Player) => {
  const { id, bones, frames, acts: table } = await about(), floor = { value: 0 }, me = await figure(id, bones, frames, floor), all = me.whole, g = gait(), acts = table as Record<Name, Act>, up = new THREE.Vector3(0, 1, 0), over = new THREE.Quaternion(), across = new THREE.Vector3(), made = new Map<string, Drawer | null>(), cold = new Map<Drawer, number>();
  let nod = 0, faces = 0, soon = SOON, leaps: Jumper | null = null, high = false;
  jumps().then((made) => { leaps = made; }).catch((e) => { console.warn("he cannot jump", String(e)); });
  const keep = (name: string) => (d: Drawer): void => { made.set(name, d); cold.set(d, WARMS); };
  const fetched = (ride: Vehicle, other: Mount | null): Drawer | null => {
    const { draw } = rows[ride], name = other ? nameOf(other) : ride;
    if (!made.has(name)) { made.set(name, null); (drawers[draw]?.(scene, other ? { ...rows[ride], model: other.model } : rows[ride]) ?? Promise.reject(new Error(`nobody draws ${draw}`))).then(keep(name)).catch((e) => { console.warn(`no ${name}`, String(e)); }); }
    return made.get(name) ?? null;
  };
  const flew = (fly: Fly): Drawer | null => {
    const name = `fly ${fly}`;
    if (!made.has(name)) { made.set(name, null); flights[fly](scene, flyers[fly]).then(keep(name)).catch((e) => { console.warn(`no ${name}`, String(e)); }); }
    return made.get(name) ?? null;
  };
  const seated = (): Drawer | null => { if (!made.has("sits")) { made.set("sits", null); sits(scene, id, bones).then(keep("sits")).catch((e) => { console.warn("he cannot sit", String(e)); }); } return made.get("sits") ?? null; };
  const around = air(scene);
  all.name = "me";
  all.visible = false;
  scene.add(all);
  return (dt: number, outside: boolean): void => {
    const now = player.pose();
    nod += (now.jolt - nod) * (1 - Math.exp(-NOD * dt));
    const p = { ...now, nod }, seen = outside && p.known && p.far > NEAR, /** The basket is round him when he looks with his own eyes. */ within = !seen && outside && p.known && p.fly === "balloon", other = taken.now?.ride === p.ride ? taken.now : null, comes = p.ride ? fetched(p.ride, other) : p.fly ? flew(p.fly) : p.sits ? seated() : null, drawn = comes && cold.has(comes) ? null : comes;
    if (soon > 0 && outside && (soon -= dt) <= 0) flew("arms");
    around(dt, p);
    if (offered.now) seated();
    if (jet.near.length) flew("jet");
    if (taken.near) fetched(taken.near.ride, taken.near);
    const arms = seen && p.ride && rows[p.ride].arms && !p.down ? hold.now : null;
    if (p.ride && hold.now) { hold.now.figure.whole.visible = false; hold.now.carry(0); }
    for (const draw of made.values()) {
      const left = draw && cold.get(draw);
      /** The first pictures of something new do not reach the screen, so it is drawn deep under the street before it takes over. */
      if (draw && left && p.known) { draw(dt, { ...p, z: p.z - DEEP }); if (left > 1) cold.set(draw, left - 1); else { cold.delete(draw); if (draw !== comes) draw(dt, null); } }
      else { hold.astride = draw === drawn ? arms : null; draw?.(dt, (seen || within) && draw === drawn ? { ...p, paint: other?.paint, within } : null); hold.astride = null; }
    }
    const held = p.ride ? null : hold.now, whole = held?.figure.whole ?? all, shown = seen && !drawn;
    all.visible = shown && !held;
    if (hold.now) { hold.now.figure.whole.visible = shown && held !== null; if ((!shown || !held) && !p.ride) hold.now.carry(0); }
    const feet = held?.feet?.({ look: body.look, way: p.face, speed: p.speed }) ?? { to: held?.aims() ? body.look : p.face, back: false };
    /** His steps wait while he is in the air, and go on with the foot he lands on. */
    if (!p.air) pace(g, acts, p.speed, p.high || p.ride !== null, dt, feet.back);
    if (high && !p.air && leaps && acts[g.now][3]) g.at[g.now] = leaps.lands(acts[g.now]);
    high = p.air !== null;
    soles.now?.(dt, p.ride || p.fly || p.sits || p.flat ? "stand" : g.now, g.at[g.now] / acts[g.now][1], p);
    const turned = feet.to - faces;
    faces += Math.atan2(Math.sin(turned), Math.cos(turned)) * (held ? 1 - Math.exp(-14 * dt) : 1);
    const aside = body.look - faces;
    held?.turns?.(Math.atan2(Math.sin(aside), Math.cos(aside)), body.tilt);
    if (!shown) { leaps?.still(); return; }
    const mix = g.mix * g.mix * (3 - 2 * g.mix), jump = p.flat ? null : leaps?.step(dt, p.air, p.speed, { a: acts[g.now], x: g.at[g.now], b: acts[g.old], y: g.at[g.old], k: mix }) ?? null;
    (held?.floor ?? floor).value = p.z - (p.air?.over ?? 0);
    whole.position.set(p.x, p.z - (jump?.sinks ?? 0), -p.y);
    whole.quaternion.setFromAxisAngle(up, faces + Math.PI / 2);
    if (p.flat) {
      /** His head goes where he flies, so he turns over about the line across that way. */
      whole.quaternion.premultiply(over.setFromAxisAngle(across.set(Math.sin(p.way), 0, Math.cos(p.way)), -p.flat * FLAT));
      whole.position.y += p.flat * THICK;
      (held?.figure ?? me).play(acts.run, acts.run[1] * 0.3, acts.stand, g.at.stand, 1 - 0.75 * p.flat);
    } else (held?.figure ?? me).play(acts[g.now], g.at[g.now], acts[g.old], g.at[g.old], mix, jump);
    held?.carry(acts[g.now][0] + (Math.floor(g.at[g.now]) % acts[g.now][1]));
  };
};
