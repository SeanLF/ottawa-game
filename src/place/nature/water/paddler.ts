import * as THREE from "three";
import { json } from "../../../base/core/fetch.ts";
import type { Drawer } from "../../../play/player/bike-rider.ts";
import { type Act, figure } from "../../../play/player/figure.ts";
import { EYE, headless } from "../../../play/player/headless.ts";
import { coat } from "./boats.ts";
import { forTools, toolAt, toolOf } from "./paddle-models.ts";
import { boats, heldAt, holds, inHands, type Tool } from "./paddle-rules.ts";
import { rowed } from "./rowing-state.ts";

interface About {
  id: string;
  poses: string;
  bones: string[];
  frames: number;
  hands: [number, number, number][];
  acts: Record<string, Act>;
}
const SHUT = 0.9;
export const paddler = async (scene: THREE.Scene): Promise<Drawer> => {
  const { id, poses, bones, frames, hands, acts }: About = await json("/models/folk/me-paddle-2.json"),
    me = await figure(id, bones.length, frames, poses, false, false, false, "ride");
  const all = new THREE.Group(),
    up = new THREE.Vector3(0, 1, 0),
    held = holds(),
    cut = headless(bones),
    head = bones.indexOf("head"),
    joint = new THREE.Matrix4(),
    eye = new THREE.Vector3(),
    { skin } = me;
  const paddles = forTools((name) => {
    const shape = toolOf(name);
    return Array.from({ length: name === "oars" ? 2 : 1 }, () => {
      const m = new THREE.Mesh(shape, coat);
      m.castShadow = m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      all.add(m);
      return m;
    });
  });
  me.feel.uHands.value = hands.map((p) => new THREE.Vector3(...p));
  me.feel.uFists.value.set(SHUT, SHUT);
  all.add(me.whole);
  all.name = "paddler";
  all.visible = false;
  scene.add(all);
  return (dt, p) => {
    const now = rowed.now;
    all.visible = p !== null && now !== null;
    if (!p || !now || !dt) return;
    const {
        kind,
        stroke: { act, side, u },
      } = now,
      { seat, floor: low, tool } = boats[kind],
      [first, count] = acts[`${kind} ${act === "stows" ? "takes" : act} ${side > 0 ? "left" : "right"}`],
      size = me.scaled();
    all.position.set(p.x, p.z + seat[1] - low, -p.y);
    all.quaternion.setFromAxisAngle(up, p.face + Math.PI / 2);
    all.scale.setScalar(size);
    me.play([first, count, 0, 0], (act === "stows" ? 1 - u : u) * (count - 1));
    for (const name in paddles) for (const m of paddles[name as Tool]) m.visible = name === tool;
    for (const [k, of] of inHands(kind, side).entries())
      toolAt(heldAt(kind, act, of, u, held), 1, paddles[tool][k].matrix);
    cut(skin, p.sees ? "headless" : "whole");
    if (!p.sees) return;
    all.updateWorldMatrix(false, true);
    eye.copy(EYE).applyMatrix4(me.joint(head, joint)).applyMatrix4(me.whole.matrixWorld).sub(p.sees);
    all.position.sub(eye);
  };
};
