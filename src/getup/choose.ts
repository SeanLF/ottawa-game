import { Quaternion, Vector3 } from "three";
import { type Limb, LIMBS, type Placed, type Root } from "../physics/body.ts";

/** Whose way it is: that of old people, or the brisk one of the player. */
export type Manner = "old" | "quick";
/** One picture of a take in which he still lies: the pieces of a body of size 1, seen from where he will stand. */
export interface Start {
  take: string;
  picture: number;
  manner?: Manner;
  pieces: readonly Placed[];
}
/** From there he gets up: `root` is where he will stand, `off` how far the pose is from his own, as an angle in radians, and `rolls` how far his chest has to turn over. */
export interface Choice {
  start: Start;
  root: Root;
  off: number;
  rolls: number;
}
const WEIGHS: Partial<Record<Limb, number>> = {
    pelvis: 4,
    chest: 4,
    head: 0.5,
    thigh_l: 1.2,
    thigh_r: 1.2,
    calf_l: 0.7,
    calf_r: 0.7,
  },
  REST = 0.35,
  ALL = LIMBS.reduce((sum, l) => sum + (WEIGHS[l] ?? REST), 0),
  HIPS = LIMBS.indexOf("pelvis"),
  CHEST = LIMBS.indexOf("chest"),
  UP = new Vector3(0, 1, 0),
  /** So much worse is a start from which he would stand up inside a wall. */ WALLED = 1.2,
  /** Whoever has a manner of his own gets up as the others do only when he lies so much more like them; nobody else does it in his. */ COMMON = 0.5,
  STRANGE = 9;
const v = new Vector3(),
  w = new Vector3(),
  q = new Quaternion(),
  r = new Quaternion();
/** Which way he lies on the ground, from his hips to his shoulders, as a turn about the vertical. */
const lengthwise = (pieces: readonly Placed[]): number => {
  v.copy(pieces[CHEST].at).sub(pieces[HIPS].at);
  w.set(0, 1, 0).applyQuaternion(pieces[HIPS].turn);
  v.addScaledVector(w, 0.1);
  return Math.atan2(v.x, v.z);
};
/** Picks the moment of all takes that is most like how he lies, whichever way he lies on the ground, and puts it so that his hips stay where they are. Nobody slides or spins: only his limbs go over into it. */
export const chosen = (
  lies: readonly Placed[],
  size: number,
  starts: readonly Start[],
  manner?: Manner,
  free: (x: number, z: number) => boolean = () => true,
): Choice | null => {
  let best: Choice | null = null,
    least = Infinity;
  const way = lengthwise(lies),
    { at: hips } = lies[HIPS];
  for (const start of starts) {
    const turn = way - lengthwise(start.pieces);
    r.setFromAxisAngle(UP, turn);
    let sum = 0;
    LIMBS.forEach((limb, i) => {
      sum += (WEIGHS[limb] ?? REST) * q.copy(r).multiply(start.pieces[i].turn).angleTo(lies[i].turn) ** 2;
    });
    const off = Math.sqrt(sum / ALL),
      stands = v.copy(start.pieces[HIPS].at).multiplyScalar(size).applyQuaternion(r),
      x = hips.x - stands.x,
      z = hips.z - stands.z,
      miss = off + (free(x, z) ? 0 : WALLED) + (start.manner === manner ? 0 : start.manner ? STRANGE : COMMON);
    if (miss >= least) continue;
    least = miss;
    best = {
      start,
      off,
      root: { x, y: 0, z, turn, size },
      rolls: w
        .set(0, 0, 1)
        .applyQuaternion(lies[CHEST].turn)
        .angleTo(new Vector3(0, 0, 1).applyQuaternion(start.pieces[CHEST].turn).applyQuaternion(r)),
    };
  }
  return best;
};
