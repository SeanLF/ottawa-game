import * as THREE from "three";
import type { Drawer } from "../../player/cycle";
import { type Act, figure } from "../../player/figure";
import { EYE, headless } from "../../player/headless.ts";
import { HIS, hauls } from "./hauls.ts";

interface About {
  bones: string[];
  frames: number;
  acts: Record<"hold" | "pull", Act>;
  hands: [number, number, number][];
}
const SHUT = 0.9,
  /** He leans back so far that his eyes would be over his own collar, so they look from so many metres farther ahead and higher. */ PAST =
    [0.2, 0.06];
/** He at the rope, seen from behind or down along his own arms. */
export const hauler = async (scene: THREE.Scene): Promise<Drawer> => {
  const { bones, frames, acts, hands }: About = await fetch(`/models/folk/${HIS}.json`).then((r) => {
      if (!r.ok) throw new Error(`${HIS}.json ${r.status}`);
      return r.json();
    }),
    floor = { value: 0 },
    me = await figure("me", bones.length, frames, floor, HIS, false, false, false, "real");
  const { whole } = me,
    up = new THREE.Vector3(0, 1, 0),
    cut = headless(bones),
    head = bones.indexOf("head"),
    joint = new THREE.Matrix4(),
    eye = new THREE.Vector3(),
    [skin] = whole.children as THREE.Mesh[];
  me.feel.uHands.value = hands.map((p) => new THREE.Vector3(...p));
  me.feel.uFists.value.set(SHUT, SHUT);
  whole.name = "hauler";
  whole.visible = false;
  scene.add(whole);
  return (_, p) => {
    const { now } = hauls;
    whole.visible = p !== null && now !== null;
    if (!p || !now) return;
    const act = acts[now.act];
    floor.value = p.z;
    whole.position.set(p.x, p.z, -p.y);
    whole.quaternion.setFromAxisAngle(up, p.face + Math.PI / 2);
    me.play(act, (now.u % 1) * act[1]);
    cut(skin, p.sees ? "headless" : "whole");
    if (!p.sees) return;
    whole.updateWorldMatrix(false, true);
    eye.copy(EYE).applyMatrix4(me.joint(head, joint)).applyMatrix4(whole.matrixWorld).sub(p.sees);
    whole.position.sub(eye);
    whole.position.x -= Math.cos(p.face) * PAST[0];
    whole.position.y -= PAST[1];
    whole.position.z += Math.sin(p.face) * PAST[0];
  };
};
