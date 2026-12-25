import { DataUtils, Matrix4, Quaternion, Vector3 } from "three";
import { fitting, frame } from "./fit.ts";

const WIDE = frame.bones.length * 12, own = new Float32Array(WIDE), made = new Float32Array(WIDE), fit = fitting(frame), point = (p: readonly number[]): Vector3 => new Vector3(p[0], p[1], p[2]);
const his = frame.his.rest.map(point), hers = frame.hers.rest.map(point), back = frame.turn.map((q) => new Quaternion(...q).invert());
/** Rows of his poses, as they lie in a table, written for her body. */
export const rewrite = (from: Uint16Array, into: Uint16Array, first: number, count: number, holds: boolean): void => {
  for (let row = first; row < first + count; row += 1) {
    for (let q = 0; q < WIDE; q += 1) own[q] = DataUtils.fromHalfFloat(from[row * WIDE + q]);
    fit(own, made, holds);
    for (let q = 0; q < WIDE; q += 1) into[row * WIDE + q] = DataUtils.toHalfFloat(made[q]);
  }
};
/** One row in floats, for bones that are drawn one by one. */
export const refit = (from: ArrayLike<number>, into: Float32Array, holds: boolean): void => fit(from, into, holds);
/** Takes a point near a bone of his resting body to the same place on hers. */
const shifts = his.map((a, k) => new Matrix4().makeRotationFromQuaternion(back[k]).setPosition(hers[k].clone().sub(a.clone().applyQuaternion(back[k]))));
export const shiftOf = (bone: number): Matrix4 => shifts[bone];
/** The palms and thumbs of his resting hands, three vectors a hand: where, and two ways. The left hand comes first. */
export const handsOf = (list: readonly Vector3[]): Vector3[] => list.map((p, k) => { const m = shifts[frame.bones.indexOf(k < 3 ? "hand_l" : "hand_r")]; return k % 3 ? p.clone().transformDirection(m).multiplyScalar(p.length()) : p.clone().applyMatrix4(m); });
