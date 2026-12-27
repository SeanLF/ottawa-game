import { Matrix4, Quaternion, Vector3 } from "three";
import { joint } from "../people/pose.ts";

export interface Frame {
  bones: string[];
  above: number[];
  rest: number[];
}
const UP = new Vector3(0, 1, 0),
  /** How far his chest turns to the side he looks, how much of the turn of the recorded chest comes on top, how far both may go before his left hand has to let go, and how far his head goes on from there, in radians. */ LEANS = 0.75,
  SWINGS = 0.6,
  MOST = 0.95,
  GLANCE = 0.9;
const clamp = (v: number, most: number): number => Math.max(-most, Math.min(most, v)),
  wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** On a ride with something to swing: his chest turns to the side he looks, his right arm swings as it was recorded, and his left hand stays where the ride has it. */
export const astride = ({ bones, above, rest: flat }: Frame) => {
  const n = bones.length,
    of = (name: string): number => bones.indexOf(name),
    rest = bones.map((_, k) => new Vector3().fromArray(flat, k * 3)),
    gaps = rest.map((p, k) => (above[k] < 0 ? p.clone() : p.clone().sub(rest[above[k]]))),
    chain = [1, 2, 3, 4, 5].map((k) => of(`spine_0${k}`)),
    chest = of("spine_05"),
    arm = ["clavicle_r", "upperarm_r", "lowerarm_r", "hand_r"].map(of),
    [shoulder, elbow, wrist] = ["upperarm_l", "lowerarm_l", "hand_l"].map(of),
    stays = bones.map((b) => /^(pelvis|thigh|calf|foot)/.test(b)),
    head = bones.map((b) => /^(neck|head|lid)/.test(b));
  const turns = bones.map(() => new Quaternion()),
    at = bones.map(() => new Vector3()),
    all = bones.map(() => new Matrix4()),
    q = new Quaternion(),
    hand = new Quaternion(),
    goal = new Vector3(),
    pole = new Vector3(),
    from = new Vector3(),
    to = new Vector3(),
    own = new Matrix4(),
    way = new Vector3();
  const heading = (turn: Quaternion): number => {
    way.set(0, 0, 1).applyQuaternion(turn);
    return Math.atan2(way.x, way.z);
  };
  const placed = (k: number): Matrix4 =>
    all[k]
      .makeRotationFromQuaternion(turns[k])
      .setPosition(from.copy(rest[k]).applyQuaternion(turns[k]).negate().add(at[k]));
  const below = (k: number): void => {
    at[k].copy(gaps[k]).applyQuaternion(turns[above[k]]).add(at[above[k]]);
  };
  /** `cells` are his bones, twelve numbers each, and are written over. `row` gives a bone of the recorded swing, `look` is where he looks in the space of his figure, and `moved` takes the space of the recording to where his chest is now. */
  return (cells: Float32Array, row: (bone: number, into: Matrix4) => Matrix4, look: Vector3, moved: Matrix4): void => {
    for (let k = 0; k < n; k += 1) {
      const c = cells.subarray(k * 12, k * 12 + 12);
      all[k].set(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8], c[9], c[10], c[11], 0, 0, 0, 1);
      turns[k].setFromRotationMatrix(all[k]).normalize();
      at[k].copy(rest[k]).applyMatrix4(all[k]);
    }
    goal.copy(at[wrist]);
    hand.copy(turns[wrist]);
    row(chest, own);
    const aside = wrap(Math.atan2(look.x, look.z) - heading(turns[chest])),
      twist = clamp(clamp(aside, LEANS) + clamp(heading(q.setFromRotationMatrix(own)), 1) * SWINGS, MOST),
      glance = clamp(aside - twist, GLANCE);
    for (let k = 0; k < n; k += 1)
      if (!stays[k]) {
        const share = chain.includes(k) ? (chain.indexOf(k) + 1) / chain.length : 1;
        turns[k].premultiply(q.setFromAxisAngle(UP, twist * share + (head[k] ? glance : 0)));
        below(k);
      }
    moved.copy(placed(chest)).multiply(own.invert());
    pole.copy(at[elbow]).sub(at[shoulder]);
    const bent = joint(at[shoulder], goal, gaps[elbow].length(), gaps[wrist].length(), pole);
    turns[shoulder].premultiply(
      q.setFromUnitVectors(
        from.copy(gaps[elbow]).applyQuaternion(turns[shoulder]).normalize(),
        to.copy(bent).sub(at[shoulder]).normalize(),
      ),
    );
    below(elbow);
    turns[elbow].premultiply(
      q.setFromUnitVectors(
        from.copy(gaps[wrist]).applyQuaternion(turns[elbow]).normalize(),
        to.copy(goal).sub(bent).normalize(),
      ),
    );
    below(wrist);
    turns[wrist].copy(hand);
    for (let k = 0; k < n; k += 1) {
      const m = arm.includes(k) ? row(k, all[k]).premultiply(moved) : stays[k] ? null : placed(k);
      if (m)
        for (let r = 0; r < 3; r += 1) for (let c = 0; c < 4; c += 1) cells[k * 12 + r * 4 + c] = m.elements[c * 4 + r];
    }
  };
};
