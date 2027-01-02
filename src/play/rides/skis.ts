import * as THREE from "three";
import { json } from "../../base/core/fetch.ts";
import { moves } from "../../base/drawing/shader-nodes/moving-objects.ts";
import { years } from "../character/current-character.ts";
import type { Drawer } from "../player/bike-rider.ts";
import { type Act as Clip, figure } from "../player/figure.ts";
import { hold } from "../player/held-item.ts";
import type { Wheels } from "../player/move.ts";
import { nodded } from "./collision-bounce.ts";
import { dust } from "./dust.ts";
import { type Act, act, between, type Gear } from "./ski-actions.ts";
import { DECK, pole, ski } from "./ski-models.ts";
import { trail } from "./tracks-left.ts";

interface About {
  id: string;
  poses: string;
  bones: number;
  frames: number;
  acts: Record<Act, Clip>;
  gear: [Gear, Gear][];
}
const FADE = 0.24;
export const skis = async (scene: THREE.Scene, row: Wheels): Promise<Drawer> => {
  const { id, poses, bones, frames, acts, gear }: About = await json("/models/folk/me-ski.json");
  const me = await figure(id, bones, frames, poses, false, false, false, "ride"),
    all = new THREE.Group(),
    lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
    [, , , , , gs, ga, gu, ts, ta, tu] = gear[0][0],
    long = Math.hypot(gs - ts, ga - ta, gu - tu);
  const pair = (g: THREE.BufferGeometry): THREE.Group => {
    const both = new THREE.Group(),
      mesh = moves(new THREE.Mesh(g, lit));
    mesh.receiveShadow = true;
    both.add(mesh);
    return both;
  };
  const board = ski(),
    stick = pole(long),
    sides = ([0, 1] as const).map((hand) => ({
      hand,
      sign: hand ? 1 : -1,
      ski: pair(board),
      pole: pair(stick),
      now: [] as number[],
      spot: new THREE.Vector3(),
    })),
    tracks = trail(scene, 2, 0.055, 0.35, "ski"),
    snow = dust(scene);
  me.whole.position.y = DECK;
  all.name = "skis";
  all.visible = false;
  all.add(me.whole, ...sides.flatMap((s) => [s.ski, s.pole]));
  scene.add(all);
  const up = new THREE.Vector3(0, 1, 0),
    hang = new THREE.Vector3(0, -1, 0),
    ahead = new THREE.Vector3(1, 0, 0),
    across = new THREE.Vector3(0, 0, 1),
    way = new THREE.Vector3(),
    lean = new THREE.Quaternion(),
    dive = new THREE.Quaternion(),
    nose = new THREE.Quaternion();
  let now: Act = "stand",
    old: Act = "stand",
    mix = 0,
    beat = 0,
    since = 0,
    slope = 0,
    at = 0,
    spray = 0;
  return (dt, p) => {
    all.visible = p !== null;
    snow.step();
    tracks.step();
    if (!p) return;
    const speed = Math.abs(p.ahead),
      c = Math.cos(p.face),
      s = Math.sin(p.face),
      rise = THREE.MathUtils.clamp(
        (p.under(p.x + c * 0.8, p.y + s * 0.8) - p.under(p.x - c * 0.8, p.y - s * 0.8)) / 1.6,
        -0.5,
        0.5,
      );
    slope += (rise - slope) * (dt ? 1 - Math.exp(-7 * dt) : 1);
    at += dt;
    since = p.beat === beat ? since + dt : 0;
    beat = p.beat;
    const next = act({ speed, going: since < 0.12, stop: p.stop, slope });
    if (next !== now) {
      old = now;
      now = next;
      mix = 1 - mix * 0.5;
    }
    mix = Math.max(0, mix - dt / FADE);
    const spot = (a: Act): number =>
        a === "stride" || a === "climb"
          ? beat * acts[a][1]
          : a === "glide" || a === "down"
            ? 1 + THREE.MathUtils.clamp(-p.lean / row.lean, -1, 1)
            : (at * acts[a][2]) % acts[a][1],
      k = mix * mix * (3 - 2 * mix),
      { tip, lift } = nodded(row.knock, p.nod);
    all.scale.setScalar(years().size);
    all.position.set(p.x, p.z + lift, -p.y);
    all.quaternion
      .setFromAxisAngle(up, p.face + (p.trick?.spin ?? 0))
      .multiply(dive.setFromAxisAngle(across, Math.atan(slope) * 0.9 - tip))
      .multiply(lean.setFromAxisAngle(ahead, p.lean * 0.55));
    me.play(acts[now], spot(now), acts[old], spot(old), k);
    for (const side of sides) {
      const { hand, sign } = side,
        g = side.now;
      side.pole.visible = hand === 0 || hold.astride === null;
      g.splice(0, g.length, ...Array.from({ length: 11 }, () => 0));
      between(gear, acts[now], spot(now), hand, g, 1 - k);
      if (k) between(gear, acts[old], spot(old), hand, g, k);
      side.ski.position.set(g[1], g[2], g[0] * sign);
      side.ski.quaternion.setFromAxisAngle(up, -g[3] * sign).multiply(nose.setFromAxisAngle(across, g[4]));
      side.pole.position.set(g[6], g[7] + DECK, g[5] * sign);
      side.pole.quaternion.setFromUnitVectors(
        hang,
        way.set(g[9] - g[6], g[10] - g[7], (g[8] - g[5]) * sign).normalize(),
      );
    }
    all.updateMatrixWorld(true);
    for (const { ski: one, now: g, spot: q, hand } of sides) {
      q.set(-0.7, 0, 0).applyMatrix4(one.matrixWorld);
      tracks.draw(hand, q.x, -q.z, p.under(q.x, -q.z), g[2] < 0.02 && speed > 0.2);
      spray += dt * (now === "plough" ? 70 : speed > 4 ? speed * 2 : 0) * (speed > 0.8 ? 1 : 0);
      for (; spray >= 1; spray -= 1) {
        const r = Math.random;
        snow.throw(
          q.x + c * r() * 0.9,
          -q.z + s * r() * 0.9,
          p.z + 0.02,
          c * speed * 0.5 + (r() - 0.5) * 1.4,
          s * speed * 0.5 + (r() - 0.5) * 1.4,
          0.3 + r() * 1.1,
          0.4 + r() * 0.4,
        );
      }
    }
  };
};
