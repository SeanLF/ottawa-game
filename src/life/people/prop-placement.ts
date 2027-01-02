import * as THREE from "three";
import { beatAt } from "./animation-frames.ts";
import { CANE, tipAt } from "./elder.ts";

const LEAN = new THREE.Euler(-0.16, 0, 0.06),
  HANDLES = 0.9,
  DOWN = new THREE.Vector3(0, -1, 0),
  held = new THREE.Matrix4(),
  at = new THREE.Vector3(),
  tilt = new THREE.Quaternion(),
  scale = new THREE.Vector3(),
  hand = new THREE.Vector3();

export const palmAct = (
  thing: string,
  act: readonly number[],
  acts: Record<string, readonly number[]>,
): readonly number[] =>
  thing === "pram"
    ? [act[0], act[1], 0, 0]
    : thing === "walker"
      ? [acts.rolls[0], acts.rolls[1], 0, 0]
      : thing === "cart"
        ? [acts.carts[0], acts.carts[1], 0, 0]
        : act;

export const leansOn = (thing: string, act: readonly number[], acts: Record<string, readonly number[]>): boolean =>
  thing === "cane" && (act[0] === acts.cane[0] || act[0] === acts["cane-stand"][0]);

export interface Work {
  thing: string;
  act: readonly number[];
  acts: Record<string, readonly number[]>;
  palm: THREE.Vector3;
  root: THREE.Matrix4;
  size: number;
  time: number;
  target?: THREE.Matrix4;
}
export const placed = ({
  thing,
  act,
  acts,
  palm,
  root,
  size,
  time,
  target = new THREE.Matrix4(),
}: Work): THREE.Matrix4 | null => {
  const leans = leansOn(thing, act, acts),
    one = 1 / size;
  if (thing === "cane" && !leans) return null;
  if (thing === "pram" || thing === "cart")
    held.compose(at.set(0, 0, palm.z), tilt.identity(), scale.set(one, palm.y, one));
  else if (thing === "walker")
    held.compose(at.set(0, 0, palm.z), tilt.identity(), scale.set(one, palm.y / HANDLES, one));
  else if (leans) {
    hand.fromArray(tipAt(act[0] === acts.cane[0] ? beatAt(act, time) / act[1] : -1)).sub(palm);
    const far = hand.length();
    held.compose(
      palm,
      tilt.setFromUnitVectors(DOWN, hand.divideScalar(far || 1)),
      scale.set(one, far / CANE.long, one),
    );
  } else held.compose(palm, thing === "umbrella" ? tilt.setFromEuler(LEAN) : tilt.identity(), scale.setScalar(one));
  return target.copy(root).multiply(held);
};
