import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { uni } from "../core";
import type { Drawer } from "../player/cycle";
import { type Act as Clip, dark, dress, figure } from "../player/figure";
import type { Wheels } from "../player/move.ts";
import { dust } from "./dust";
import { nodded } from "./knock.ts";
import { soft, tinted } from "./parts";
import { type Act, act, shaky } from "./stroke.ts";
import { trail } from "./trail";

type Side = "l" | "r";
interface About { id: string; poses: string; bones: number; frames: number; acts: Record<Act, Clip>; feet: Record<Side, { bone: number; at: [number, number, number] }> }
const SHELL = 0x2c3137, CUFF = 0x3a4148, SOLE = 0x8a5a34, LACE = 0xd9cfbb, STEEL = 0x9aa3a8, WHEEL = 0xd8c9a4, HUB = 0xc8643a, HIGH = 0.09, FADE = 0.22, SWING = 0.13;
/** A boot in the space of the standing body: up is y, the toes point along z, the sole is at 0. */
const boot = (paved: boolean): THREE.BufferGeometry => {
  const parts = [tinted(soft(0.106, 0.075, 0.3, 0.034).translate(0, 0.045, 0.065), SHELL), tinted(soft(0.1, 0.09, 0.19, 0.036).rotateX(0.22).translate(0, 0.1, 0.02), SHELL), tinted(soft(0.116, 0.125, 0.134, 0.042).rotateX(0.1).translate(0, 0.172, -0.012), CUFF), tinted(soft(0.106, 0.018, 0.306, 0.008).translate(0, 0.007, 0.065), SOLE)];
  for (let k = 0; k < 4; k += 1) parts.push(tinted(soft(0.07, 0.007, 0.012, 0.003).rotateX(0.5).translate(0, 0.108 + k * 0.03, 0.115 - k * 0.022), LACE));
  if (paved) {
    parts.push(tinted(soft(0.024, 0.034, 0.27, 0.006).translate(0, -0.016, 0.06), STEEL), tinted(soft(0.03, 0.03, 0.045, 0.01).translate(0, -0.035, -0.115), SHELL));
    for (let k = 0; k < 4; k += 1) for (const [r, w, tone] of [[0.038, 0.022, WHEEL], [0.014, 0.027, HUB]] as const) parts.push(tinted(new THREE.CylinderGeometry(r, r, w, 18).rotateZ(Math.PI / 2).translate(0, -HIGH + 0.038, -0.055 + k * 0.078), tone));
  } else {
    parts.push(tinted(soft(0.02, 0.04, 0.07, 0.006).translate(0, -0.02, 0.155), LACE), tinted(soft(0.02, 0.04, 0.07, 0.006).translate(0, -0.02, -0.035), LACE), tinted(soft(0.02, 0.016, 0.27, 0.005).translate(0, -0.045, 0.06), LACE), tinted(soft(0.0045, 0.045, 0.31, 0.002).translate(0, -HIGH + 0.024, 0.062), STEEL));
  }
  return mergeGeometries(parts);
};
/** How the foot stands in one frame, and between two. */
const posed = (table: Uint16Array, bones: number, bone: number, [first, count]: Clip, at: number, into: Float64Array, share: number): void => {
  const low = Math.floor(at), k = at - low;
  for (const [frame, part] of [[first + low % count, 1 - k], [first + (low + 1) % count, k]] as const) if (part) for (let q = 0, o = (frame * bones + bone) * 12; q < 12; q += 1) into[q] += THREE.DataUtils.fromHalfFloat(table[o + q]) * part * share;
};
export const skates = async (scene: THREE.Scene, row: Wheels): Promise<Drawer> => {
  const { stroke } = row;
  if (!stroke) throw new Error(`${row.label} has no stroke`);
  const { id, poses, bones, frames, acts, feet }: About = await fetch("/models/folk/me-skate.json").then((r) => { if (!r.ok) throw new Error(`me-skate.json ${r.status}`); return r.json(); });
  const floor = { value: 0 }, [me, table] = await Promise.all([figure(id, bones, frames, floor, poses), fetch(`/models/folk/${poses}.bones`).then(async (r) => { if (!r.ok) throw new Error(`${poses}.bones ${r.status}`); return new Uint16Array(await r.arrayBuffer()); })]);
  const all = new THREE.Group(), more = { uFloor: floor }, lit = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), false, more, false), cast = dress(dark(), true, more, false), snow = dust(scene), cuts = trail(scene, 2, 0.02, 0.35, "blade");
  const shapes = { ice: boot(false), paved: boot(true) }, shoes = (["l", "r"] as const).map((side) => {
    const { bone, at } = feet[side], stand = new THREE.Matrix4().makeTranslation(at[0], 0, at[2]), meshes = [new THREE.Mesh(shapes.ice, lit), new THREE.Mesh(shapes.ice, cast)];
    for (const m of meshes) { m.matrixAutoUpdate = false; m.receiveShadow = true; m.frustumCulled = false; me.whole.add(m); }
    return { bone, stand, meshes, cells: new Float64Array(12), m: new THREE.Matrix4(), spot: new THREE.Vector3() };
  });
  all.name = "skates";
  all.visible = false;
  me.whole.position.y = HIGH;
  all.add(me.whole);
  scene.add(all);
  const up = new THREE.Vector3(0, 1, 0), ahead = new THREE.Vector3(1, 0, 0), side = new THREE.Vector3(0, 0, 1), bank = new THREE.Quaternion(), dive = new THREE.Quaternion();
  let now: Act = "stand", old: Act = "stand", mix = 0, beat = 0, since = 0, stop = 0, over = 0, spray = 0;
  return (dt, p) => {
    all.visible = p !== null;
    snow.step();
    cuts.step();
    if (!p) return;
    const ice = p.on !== "smooth" && p.on !== "rough", t = uni.uT.value, speed = Math.abs(p.ahead), stopping = p.stop * (ice ? 1 : 0);
    since = p.beat === beat ? since + dt : 0;
    beat = p.beat;
    const next = act({ speed, going: since < 0.12, stop: p.stop, ice }, stroke), at = (a: Act) => ({ skate: beat * acts.skate[1], glide: 1 + THREE.MathUtils.clamp(-p.lean / row.lean, -1, 1), wobble: (t * acts.wobble[2]) % acts.wobble[1], stand: 0, stop: 0, heel: 0 })[a];
    if (next !== now) { old = now; now = next; mix = 1 - mix * 0.5; }
    mix = Math.max(0, mix - dt / FADE);
    if (dt) stop += (stopping - stop) * (1 - Math.exp(-14 * dt));
    const { tip, lift } = nodded(row.knock, p.nod), swing = (now === "skate" ? 1 - mix : old === "skate" ? mix : 0) * Math.min(1, speed / 3) * SWING;
    over = Math.cos((beat - 0.22) * Math.PI * 2) * swing;
    const c = Math.cos(p.face), s = Math.sin(p.face), x = p.x - s * over, y = p.y + c * over;
    floor.value = p.z;
    all.position.set(x, p.z + lift, -y);
    all.quaternion.setFromAxisAngle(up, p.face + stop * 1.35).multiply(bank.setFromAxisAngle(ahead, p.lean * 0.75 * (1 - stop) + shaky(stroke, speed) * Math.sin(t * 5.3) * 0.05)).multiply(dive.setFromAxisAngle(side, -tip));
    const k = mix * mix * (3 - 2 * mix), a = at(now), b = at(old);
    me.play(acts[now], a, acts[old], b, k);
    all.updateMatrixWorld(true);
    for (const shoe of shoes) {
      shoe.cells.fill(0);
      posed(table, bones, shoe.bone, acts[now], a, shoe.cells, 1 - k);
      if (k) posed(table, bones, shoe.bone, acts[old], b, shoe.cells, k);
      const e = shoe.cells;
      shoe.m.set(e[0], e[1], e[2], e[3], e[4], e[5], e[6], e[7], e[8], e[9], e[10], e[11], 0, 0, 0, 1).multiply(shoe.stand);
      for (const mesh of shoe.meshes) { mesh.geometry = ice ? shapes.ice : shapes.paved; mesh.matrix.copy(shoe.m); mesh.matrixWorldNeedsUpdate = true; }
      shoe.spot.set(0, -HIGH, 0.06).applyMatrix4(shoe.m).applyMatrix4(me.whole.matrixWorld);
    }
    if (!ice) return;
    shoes.forEach(({ spot }, n) => cuts.draw(n, spot.x, -spot.z, p.z, spot.y < p.z + 0.03 && speed > 0.4));
    spray += stop > 0.6 && speed > 1 ? dt * 260 * Math.min(1, speed / 6) : 0;
    for (; spray >= 1; spray -= 1) { const { spot } = shoes[spray % 2 < 1 ? 0 : 1], r = Math.random, fast = speed * (0.5 + r() * 0.5); snow.throw(spot.x + (r() - 0.5) * 0.3, -spot.z + (r() - 0.5) * 0.3, p.z + 0.02, c * fast - s * (r() - 0.5) * 2.4, s * fast + c * (r() - 0.5) * 2.4, 0.5 + r() * 1.9, 0.5 + r() * 0.5); }
  };
};
