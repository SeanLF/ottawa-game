import * as THREE from "three";
import { me as body, uni } from "../core/core";
import { MINE } from "../people/mine";
import type { Drawer } from "../player/cycle";
import { type Act, figure } from "../player/figure";
import { burner } from "./burner";
import { basket, cloth, FIRE, flame, MOUTH, net, rig } from "./envelope.ts";
import type { Flyer } from "./flight.ts";
import { type Held, type Limbs, limbs } from "./limbs.ts";
import { aloft, eased, solid } from "./parts";
import { sky } from "./sky.ts";
import { type Stance, STANCES } from "./stage.ts";

const ONLY: Act = [0, 1, 0, 0],
  BOARDS = 0.07,
  FILLS = 3.2,
  REACHES = -2.75,
  BENDS = 0.3,
  SWINGS = 0.012,
  GLOWS = 0.5,
  DAY = 0.3;
/** How the fire lights the cloth from inside: brightest at the mouth. */
const lights = (): THREE.DataTexture => {
  const n = 32,
    map = new THREE.DataTexture(
      Uint8Array.from({ length: n * 4 }, (_, k) =>
        k % 4 === 3 ? 255 : Math.round(255 * Math.exp((-3.4 * (k >> 2)) / n)),
      ),
      1,
      n,
    );
  Object.assign(map, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, needsUpdate: true });
  return map;
};
/** A balloon of canvas over a basket of willow. He stands in it, turns to where he looks, and reaches for the handle of the burner while it burns. */
export const balloon = async (scene: THREE.Scene, row: Flyer): Promise<Drawer> => {
  const about: Limbs & { hands: [number, number, number][]; stances: Record<Stance, Held> } = await fetch(
    "/models/folk/me-stances-3.json",
  ).then((r) => {
    if (!r.ok) throw new Error(`me-stances-3.json ${r.status}`);
    return r.json();
  });
  const held = limbs(about),
    stands = Object.fromEntries(STANCES.map((n) => [n, Number(n === "stands")])) as Record<Stance, number>,
    floor = { value: 0 },
    me = await figure(MINE.body, about.bones.length, 1, floor, held.cells, false, false, false, "real"),
    all = new THREE.Group(),
    high = new THREE.Group(),
    roars = burner();
  const canvas = solid(cloth(), floor, {
      roughness: 0.92,
      emissive: 0xff9a45,
      emissiveMap: lights(),
      emissiveIntensity: 0,
    }),
    fire = new THREE.Mesh(
      flame(),
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    ),
    lit = canvas.children.flatMap((o) =>
      o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial ? [o.material] : [],
    );
  me.feel.uHands.value = about.hands.map((p) => new THREE.Vector3(...p));
  me.whole.position.y = BOARDS;
  high.position.y = MOUTH;
  high.add(canvas, solid(net(), floor, { roughness: 0.95 }));
  fire.position.y = FIRE;
  all.add(me.whole, solid(basket(), floor, { roughness: 0.85 }), solid(rig(), floor, { roughness: 0.6 }), high, fire);
  all.name = "balloon";
  all.visible = false;
  scene.add(all);
  let burns = 0,
    full = 0,
    turned = 0;
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) {
      full = 0;
      roars(0);
      return;
    }
    const t = uni.uT.value,
      look = body.look - p.face;
    burns += (Number(sky.burns) - burns) * eased(sky.burns ? 14 : 7, dt);
    full += (1 - full) * eased(FILLS, dt);
    turned += Math.atan2(Math.sin(look - turned), Math.cos(look - turned)) * eased(5, dt);
    roars(Number(sky.burns));
    floor.value = p.under(p.x, p.y);
    aloft(all, p, Math.sin(t * 0.7) * SWINGS, p.lean + Math.sin(t * 0.53 + 1) * SWINGS, Math.sin(t * 0.8) * row.hover);
    high.scale.set(0.45 + 0.55 * full, 0.55 + 0.45 * full, 0.45 + 0.55 * full);
    fire.visible = burns > 0.03;
    fire.scale.set(
      0.8 + 0.2 * burns,
      burns * (0.92 + 0.08 * Math.sin(t * 37) + 0.05 * Math.sin(t * 61)),
      0.8 + 0.2 * burns,
    );
    for (const m of lit)
      m.emissiveIntensity = burns * GLOWS * (DAY + (1 - DAY) * uni.uNight.value) * (0.94 + 0.06 * Math.sin(t * 29));
    me.whole.visible = !p.within;
    if (p.within) return;
    me.whole.rotation.y = Math.PI / 2 + turned;
    held.nudge("upperarm_r").set(REACHES * burns, 0, 0);
    held.nudge("lowerarm_r").set(-BENDS * burns, 0, 0);
    held.nudge("head").set(-0.35 * burns + Math.sin(t * 0.6) * 0.02, Math.sin(t * 0.37) * 0.12 * (1 - burns), 0);
    held.mix(stands);
    me.fresh();
    me.feel.uFists.value.set(...held.fists);
    me.play(ONLY, 0);
  };
};
