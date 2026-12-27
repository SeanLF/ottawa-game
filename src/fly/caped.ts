import * as THREE from "three";
import type { Figure } from "../player/figure";
import { cape } from "./cape.ts";

/** Where a cape is fastened: right and left on the upper back of the resting body. */
const AT = [0.17, 1.485, -0.085] as const;
/** The upper back among the bones of everybody. */
const CHEST = 5;
/** A cape for a body on the ground. */
export const caped = (scene: THREE.Scene, me: Figure) => {
  let cloth: ReturnType<typeof cape> | null = null,
    fresh = true,
    was = false;
  const joint = new THREE.Matrix4(),
    left = new THREE.Vector3(),
    right = new THREE.Vector3(),
    back = new THREE.Vector3(),
    speed = new THREE.Vector3();
  return {
    /** Which of its bones carries it. */ chest: CHEST,
    gone() {
      if (!was) fresh = true;
      was = false;
      if (cloth) cloth.mesh.visible = false;
    },
    /** After he was posed and put where he stands; `goes`: metres a second on the map. */
    step(
      dt: number,
      goes: { x: number; y: number },
      /** Whoever is drawn in his place, because he holds something. */ who: Pick<Figure, "joint" | "whole"> = me,
    ): void {
      cloth ??= cape(scene);
      who.whole.updateWorldMatrix(false, false);
      joint.copy(who.joint(this.chest, joint)).premultiply(who.whole.matrixWorld);
      cloth.hangs(
        left.set(...AT).applyMatrix4(joint),
        right.set(-AT[0], AT[1], AT[2]).applyMatrix4(joint),
        back.set(0, 0, -1).transformDirection(joint),
        speed.set(goes.x, 0, -goes.y),
        dt,
        fresh,
      );
      fresh = false;
      was = true;
    },
  };
};
