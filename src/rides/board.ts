import * as THREE from "three";
import { uni } from "../core/core";
import type { Drawer } from "../player/cycle";
import { dark, dress, figure } from "../player/figure";
import { nodded } from "./knock.ts";
import { bent } from "../tricks/tuck.ts";
import type { Wheels } from "../player/move.ts";
import { years } from "../you/who";

export interface About {
  id: string;
  bones: number;
  frames: number;
  acts: Record<string, readonly [first: number, count: number, fps: number, speed: number]>;
  board: { first: number; leans: number; rushes: number };
}
export const about = (): Promise<About> =>
  fetch("/models/folk/me.json").then((r) => {
    if (!r.ok) throw new Error(`me.json ${r.status}`);
    return r.json();
  });
const ALONG = [1, 0] as const,
  TAIL = 0.42,
  ON_ITS_BACK = 0.09,
  LONG = 1.18,
  WIDE = 0.34,
  THICK = 0.05;
const deck = (floor: THREE.IUniform<number>): THREE.Group => {
  const line = new THREE.Shape(),
    a = LONG / 2 - WIDE / 2,
    r = WIDE / 2,
    whole = new THREE.Group();
  line.moveTo(-a, -r);
  line.lineTo(a, -r);
  line.absarc(a, 0, r, -Math.PI / 2, Math.PI / 2, false);
  line.lineTo(-a, r);
  line.absarc(-a, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  const plank = new THREE.ExtrudeGeometry(line, {
      depth: THICK,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 2,
      curveSegments: 12,
      steps: 1,
    }).rotateX(-Math.PI / 2),
    at = plank.getAttribute("position"),
    more = { uFloor: floor };
  for (let k = 0; k < at.count; k += 1) {
    const over = Math.max(0, Math.abs(at.getX(k)) - 0.36);
    at.setY(k, at.getY(k) + over * over * 1.5);
  }
  plank.computeVertexNormals();
  const wood = new THREE.Mesh(
      plank,
      dress(new THREE.MeshStandardMaterial({ color: 0xa8733f, roughness: 0.6 }), false, more, false),
    ),
    grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.006, 0.24).translate(0, THICK + 0.014, 0),
      dress(new THREE.MeshStandardMaterial({ color: 0x2f4a3c, roughness: 0.95 }), false, more, false),
    ),
    glow = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.012, 0.1).translate(0, -0.016, 0),
      new THREE.MeshBasicMaterial({ color: 0xffe2a8 }),
    ),
    shade = new THREE.Mesh(plank, dress(dark(), true, more, false));
  wood.receiveShadow = grip.receiveShadow = shade.receiveShadow = true;
  whole.add(wood, grip, glow, shade);
  return whole;
};
export const board = async (scene: THREE.Scene, row: Wheels): Promise<Drawer> => {
  const {
      id,
      bones,
      frames,
      board: { first, leans, rushes },
    } = await about(),
    floor = { value: 0 },
    me = await figure(id, bones, frames, floor, id, false, true, false, "ride"),
    all = new THREE.Group(),
    up = new THREE.Vector3(0, 1, 0),
    side = new THREE.Vector3(0, 0, 1),
    dive = new THREE.Quaternion(),
    within = (v: number, most: number) => Math.max(0, Math.min(most, ((v + 1) / 2) * most));
  const plank = deck(floor),
    knees = bent(id, bones);
  let rush = 0,
    was = 0;
  me.whole.position.y = THICK + 0.012;
  all.name = "board";
  all.visible = false;
  all.add(me.whole, plank);
  scene.add(all);
  return (dt, p) => {
    all.visible = p !== null;
    if (!p) return;
    if (dt) {
      rush += (Math.max(-1, Math.min(1, (p.ahead - was) / dt / row.push)) - rush) * (1 - Math.exp(-5 * dt));
      was = p.ahead;
    }
    const t = uni.uT.value,
      lean = within(p.lean / row.lean + Math.sin(t * 0.9) * 0.06, leans - 1),
      push = within(rush + Math.sin(t * 0.55 + 1) * 0.08, rushes - 1),
      low = Math.min(rushes - 2, Math.floor(push)),
      { tip, lift } = nodded(row.knock, p.nod);
    floor.value = p.z;
    all.scale.setScalar(years().size);
    all.position.set(p.x, p.z + row.hover + Math.sin(t * 1.9) * 0.018 + lift, -p.y);
    all.quaternion.setFromAxisAngle(up, p.face).multiply(dive.setFromAxisAngle(side, -tip));
    const { trick, empty } = p,
      nose = trick?.pitch ?? 0;
    plank.position.set(TAIL * (Math.cos(nose) - 1), TAIL * Math.sin(nose) - (trick?.drops ?? 0), 0);
    plank.rotation.set(trick?.roll ?? 0, trick?.yaw ?? 0, nose, "YXZ");
    me.whole.visible = !empty;
    if (empty) {
      all.position.y =
        p.z + ON_ITS_BACK + (row.hover - ON_ITS_BACK) * (1 - Math.min(1, Math.abs(empty.roll) / Math.PI));
      plank.rotation.x = empty.roll;
    }
    /** In a trick he stands in the nearest of his poses, with his legs drawn up or on the deck as it tilts. */
    const shaped = knees(first + Math.round(push) * leans + Math.round(lean), trick, {
      pitch: nose,
      tail: TAIL,
      nose: ALONG,
    });
    me.play(
      [first + low * leans, leans, 0, 0],
      lean,
      [first + (low + 1) * leans, leans, 0, 0],
      lean,
      push - low,
      shaped,
    );
  };
};
