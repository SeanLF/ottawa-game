import { DataUtils, Matrix4, Quaternion, Vector3 } from "three";
import { fitting, frame } from "./fit.ts";

const WIDE = frame.bones.length * 12, own = new Float32Array(WIDE), made = new Float32Array(WIDE), point = (p: readonly number[]): Vector3 => new Vector3(p[0], p[1], p[2]), his = frame.his.rest.map(point);
/** Whose resting body a shape was made on, and how large that body is beside a grown one. */
export type Bones = "his" | "hers" | "girl" | "boy";
const NATURAL: Record<Bones, number> = { his: 1, hers: 1, girl: 0.79, boy: 0.79 };
/** Takes the poses of a grown man to another body. */
export interface Build {
  /** Rows of his poses, as they lie in a table, written for this body. */ rewrite: (from: Uint16Array, into: Uint16Array, first: number, count: number, holds: boolean) => void;
  /** One row in floats, for bones that are drawn one by one. */ refit: (from: ArrayLike<number>, into: Float32Array, holds: boolean) => void;
  /** Takes a point near a bone of his resting body to the same place on this one. */ shiftOf: (bone: number) => Matrix4;
  /** The palms and thumbs of his resting hands, three vectors a hand: where, and two ways. The left hand comes first. */ handsOf: (list: readonly Vector3[]) => Vector3[];
}
const build = (bones: Bones, grown: number): Build => {
  const { turn, ...side } = bones === "his" ? { ...frame.his, turn: frame.turn.map((): [number, number, number, number] => [0, 0, 0, 1]) } : bones === "hers" ? { ...frame.hers, turn: frame.turn } : frame[bones];
  const fit = fitting({ bones: frame.bones, above: frame.above, turn, his: frame.his, hers: side }, grown), rest = side.rest.map(point), back = turn.map((q) => new Quaternion(...q).invert()), small = new Vector3().setScalar(1 / grown);
  const shifts = his.map((a, k) => new Matrix4().compose(rest[k].clone().sub(a.clone().applyQuaternion(back[k]).divideScalar(grown)), back[k], small));
  return {
    rewrite: (from, into, first, count, holds) => {
      for (let row = first; row < first + count; row += 1) {
        for (let q = 0; q < WIDE; q += 1) own[q] = DataUtils.fromHalfFloat(from[row * WIDE + q]);
        fit(own, made, holds);
        for (let q = 0; q < WIDE; q += 1) into[row * WIDE + q] = DataUtils.toHalfFloat(made[q]);
      }
    },
    refit: (from, into, holds) => { fit(from, into, holds); },
    shiftOf: (bone) => shifts[bone],
    handsOf: (list) => list.map((p, k) => { const m = shifts[frame.bones.indexOf(k < 3 ? "hand_l" : "hand_r")]; return k % 3 ? p.clone().transformDirection(m).multiplyScalar(p.length()) : p.clone().applyMatrix4(m); }),
  };
};
const builds = new Map<string, Build>();
/** The build of a body, or null when it is his own and nothing has to be changed. In the poses it is as large as a grown one and gets its `size` when it is drawn, so its steps are as long as its legs; with `real` it is its own size in them already, for a seat and a handlebar that were made for others. */
export const buildFor = (bones: Bones, size = 1, real = false): Build | null => {
  const grown = (real ? size : 1) / NATURAL[bones], key = `${bones} ${grown.toFixed(4)}`;
  if (bones === "his" && grown === 1) return null;
  const had = builds.get(key) ?? build(bones, grown);
  builds.set(key, had);
  return had;
};
/** The women of full size, who are asked for most. */
const hers = buildFor("hers") as Build;
export const { rewrite, refit, shiftOf, handsOf } = hers;
