import * as THREE from "three";
import { uni } from "../core/core";
import type { Drawer } from "../player/cycle";
import { type Act as Clip, figure } from "../player/figure";
import type { Wheels } from "../player/move.ts";
import { HIGH } from "./boot";
import { dust } from "./dust";
import { nodded } from "./knock.ts";
import { type Feet, shoes } from "./shoes";
import { type Act, act, shaky } from "./stroke.ts";
import { trail } from "./trail";
import { years } from "../you/who";

interface About {
  id: string;
  poses: string;
  bones: number;
  frames: number;
  acts: Record<Act, Clip>;
  feet: Feet;
}
const FADE = 0.22,
  SWING = 0.13;
export const skates = async (scene: THREE.Scene, row: Wheels): Promise<Drawer> => {
  const { stroke } = row;
  if (!stroke) throw new Error(`${row.label} has no stroke`);
  const { id, poses, bones, frames, acts, feet }: About = await fetch("/models/folk/me-skate.json").then((r) => {
    if (!r.ok) throw new Error(`me-skate.json ${r.status}`);
    return r.json();
  });
  const floor = { value: 0 },
    me = await figure(id, bones, frames, floor, poses, false, true, false, "ride");
  const all = new THREE.Group(),
    ice = row.ground === "ice",
    boots = shoes(me, feet, !ice, floor),
    snow = dust(scene),
    cuts = trail(scene, 2, 0.02, 0.35, "blade");
  all.name = "skates";
  all.visible = false;
  me.whole.position.y = HIGH;
  all.add(me.whole);
  scene.add(all);
  const up = new THREE.Vector3(0, 1, 0),
    ahead = new THREE.Vector3(1, 0, 0),
    side = new THREE.Vector3(0, 0, 1),
    bank = new THREE.Quaternion(),
    dive = new THREE.Quaternion();
  let now: Act = "stand",
    old: Act = "stand",
    mix = 0,
    beat = 0,
    since = 0,
    stop = 0,
    over = 0,
    spray = 0;
  return (dt, p) => {
    all.visible = p !== null;
    snow.step();
    cuts.step();
    if (!p) return;
    const t = uni.uT.value,
      speed = Math.abs(p.ahead),
      stopping = p.stop * (ice ? 1 : 0);
    since = p.beat === beat ? since + dt : 0;
    beat = p.beat;
    const next = act({ speed, going: since < 0.12, stop: p.stop, ice }, stroke),
      at = (a: Act) =>
        ({
          skate: beat * acts.skate[1],
          glide: 1 + THREE.MathUtils.clamp(-p.lean / row.lean, -1, 1),
          wobble: (t * acts.wobble[2]) % acts.wobble[1],
          stand: 0,
          stop: 0,
          heel: 0,
        })[a];
    if (next !== now) {
      old = now;
      now = next;
      mix = 1 - mix * 0.5;
    }
    mix = Math.max(0, mix - dt / FADE);
    if (dt) stop += (stopping - stop) * (1 - Math.exp(-14 * dt));
    const { tip, lift } = nodded(row.knock, p.nod),
      swing = (now === "skate" ? 1 - mix : old === "skate" ? mix : 0) * Math.min(1, speed / 3) * SWING;
    over = Math.cos((beat - 0.22) * Math.PI * 2) * swing;
    const c = Math.cos(p.face),
      s = Math.sin(p.face),
      x = p.x - s * over,
      y = p.y + c * over;
    floor.value = p.z;
    all.scale.setScalar(years().size);
    all.position.set(x, p.z + lift, -y);
    all.quaternion
      .setFromAxisAngle(up, p.face + stop * 1.35 + (p.trick?.spin ?? 0))
      .multiply(
        bank.setFromAxisAngle(ahead, p.lean * 0.75 * (1 - stop) + shaky(stroke, speed) * Math.sin(t * 5.3) * 0.05),
      )
      .multiply(dive.setFromAxisAngle(side, -tip));
    const k = mix * mix * (3 - 2 * mix),
      a = at(now),
      b = at(old);
    me.play(acts[now], a, acts[old], b, k);
    all.updateMatrixWorld(true);
    boots.step();
    if (!ice) return;
    boots.pair.forEach(({ spot }, n) => cuts.draw(n, spot.x, -spot.z, p.z, spot.y < p.z + 0.03 && speed > 0.4));
    spray += stop > 0.6 && speed > 1 ? dt * 260 * Math.min(1, speed / 6) : 0;
    for (; spray >= 1; spray -= 1) {
      const { spot } = boots.pair[spray % 2 < 1 ? 0 : 1],
        r = Math.random,
        fast = speed * (0.5 + r() * 0.5);
      snow.throw(
        spot.x + (r() - 0.5) * 0.3,
        -spot.z + (r() - 0.5) * 0.3,
        p.z + 0.02,
        c * fast - s * (r() - 0.5) * 2.4,
        s * fast + c * (r() - 0.5) * 2.4,
        0.5 + r() * 1.9,
        0.5 + r() * 0.5,
      );
    }
  };
};
