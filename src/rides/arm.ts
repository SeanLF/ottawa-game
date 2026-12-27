import * as THREE from "three";
import { me } from "../core/core";
import type { Pane } from "../harm/harm.ts";
import { type Figure, figure, MINE } from "../player/figure";
import { headless } from "../player/headless.ts";
import { hold } from "../player/hold";
import { wrap } from "../player/move.ts";
import { mirrored, shoulderAt } from "./window.ts";

/** Where his right arm begins, measured in Male_Adult_08. */
const SHOULDER = new THREE.Vector3(-0.21, 1.428, -0.025),
  SITS = [0, 24, 0, 0] as const,
  QUICK = 11,
  BONE = "upperarm_r";
/** His arm with a gun, out of the window of what he drives. The rest of him is behind dark glass, so it is not drawn. He sits on the left and all his gun poses are for the right hand, so this is his mirror image. */
export const arm = async (scene: THREE.Scene) => {
  const { bones } = await fetch("/models/folk/me-jumps-1.json").then((r) => {
    if (!r.ok) throw new Error(`me-jumps-1.json ${r.status}`);
    return r.json() as Promise<{ bones: string[] }>;
  });
  const his: Figure = await figure(
      MINE.body,
      bones.length,
      SITS[1],
      { value: 0 },
      "driver-1-Male_Adult.pose",
      false,
      false,
      false,
      "real",
    ),
    cuts = headless(bones),
    [skin, shade] = his.whole.children as [THREE.Mesh, THREE.Mesh],
    at = new THREE.Vector3(),
    joint = new THREE.Matrix4(),
    mirror = new THREE.Matrix4(),
    root = bones.indexOf(BONE);
  let raised = 0;
  his.whole.matrixAutoUpdate = his.whole.visible = shade.visible = false;
  scene.add(his.whole);
  /** `place` is the car, or null when nothing is to be seen of him. */
  return (dt: number, place: THREE.Matrix4 | null, pane: Pane | null, face: number): void => {
    his.whole.visible = place !== null && pane !== null;
    if (!place || !pane) {
      raised = 0;
      return;
    }
    raised += ((hold.astride?.aims() ? 1 : 0) - raised) * (1 - Math.exp(-QUICK * dt));
    his.whole.matrix.copy(place).multiply(mirror.makeScale(-1, 1, 1));
    his.play(SITS, 0);
    /** His chest turns as he aims, so the shoulder is looked up after that and brought back to the window. */
    at.copy(SHOULDER).applyMatrix4(his.joint(root, joint));
    mirrored(his.whole.matrix, place, at, shoulderAt(pane, raised, wrap(me.look - face)));
    his.play(SITS, 0);
    cuts(skin, "arm");
  };
};
