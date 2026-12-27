import * as THREE from "three";
import type { Drawer } from "../player/cycle";
import { type Act, figure } from "../player/figure";
import { EYE, headless } from "../player/headless.ts";
import { coat } from "./boats";
import { rowed } from "./rowed.ts";
import { boats, heldAt, holds, inHands, type Tool } from "./stroke.ts";
import { forTools, toolAt, toolOf } from "./tools.ts";

interface About {
  id: string;
  poses: string;
  bones: string[];
  frames: number;
  hands: [number, number, number][];
  acts: Record<string, Act>;
}
const SHUT = 0.9;
/** He on the seat of a canoe, a kayak or a rowboat, with a paddle or the oars in his hands. The seat's top is the origin of his poses and of the paddle, so both fit whoever he is, however tall. */
export const paddler = async (scene: THREE.Scene): Promise<Drawer> => {
  const { id, poses, bones, frames, hands, acts }: About = await fetch("/models/folk/me-paddle-2.json").then((r) => {
      if (!r.ok) throw new Error(`me-paddle-2.json ${r.status}`);
      return r.json();
    }),
    floor = { value: 0 },
    me = await figure(id, bones.length, frames, floor, poses, false, false, false, "ride");
  const all = new THREE.Group(),
    up = new THREE.Vector3(0, 1, 0),
    held = holds(),
    cut = headless(bones),
    head = bones.indexOf("head"),
    joint = new THREE.Matrix4(),
    eye = new THREE.Vector3(),
    [skin, shade] = me.whole.children as [THREE.Mesh, THREE.Mesh];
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
  /** His shadow is laid flat on one height, and would come out through the side of the boat. */
  shade.visible = false;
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
    floor.value = p.z;
    all.position.set(p.x, p.z + seat[1] - low, -p.y);
    all.quaternion.setFromAxisAngle(up, p.face + Math.PI / 2);
    all.scale.setScalar(size);
    me.play([first, count, 0, 0], (act === "stows" ? 1 - u : u) * (count - 1));
    for (const name in paddles) for (const m of paddles[name as Tool]) m.visible = name === tool;
    for (const [k, of] of inHands(kind, side).entries())
      toolAt(heldAt(kind, act, of, u, held), 1, paddles[tool][k].matrix);
    cut(skin, p.sees ? "headless" : "whole");
    if (!p.sees) return;
    /** With his own eyes he looks out from where they are in his head, or his arms would be right before them. */
    all.updateWorldMatrix(false, true);
    eye.copy(EYE).applyMatrix4(me.joint(head, joint)).applyMatrix4(me.whole.matrixWorld).sub(p.sees);
    all.position.sub(eye);
  };
};
