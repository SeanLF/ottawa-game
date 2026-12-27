import { DataUtils, Matrix4, Quaternion, Vector3 } from "three";
import { fitting, frame } from "./fit.ts";

const WIDE = frame.bones.length * 12,
  own = new Float32Array(WIDE),
  made = new Float32Array(WIDE),
  point = (p: readonly number[]): Vector3 => new Vector3(p[0], p[1], p[2]),
  his = frame.his.rest.map(point);
/** Whose resting body a shape was made on, and how large that body is beside a grown one. */
export type Bones = "his" | "hers" | "girl" | "boy";
const NATURAL: Record<Bones, number> = { his: 1, hers: 1, girl: 0.79, boy: 0.79 };
/** Takes the poses of a grown man to another body. */
export interface Build {
  /** Rows of his poses, as they lie in a table, written for this body. */ rewrite: (
    from: Uint16Array,
    into: Uint16Array,
    first: number,
    count: number,
    holds: boolean,
  ) => void;
  /** One row in floats, for bones that are drawn one by one. */ refit: (
    from: ArrayLike<number>,
    into: Float32Array,
    holds: boolean,
  ) => void;
  /** Takes a point near a bone of his resting body to the same place on this one. */ shiftOf: (
    bone: number,
  ) => Matrix4;
  /** The palms and thumbs of his resting hands, three vectors a hand: where, and two ways. The left hand comes first. */ handsOf: (
    list: readonly Vector3[],
  ) => Vector3[];
}
/** How a small child differs from a larger one: how much larger its head is, and how much shorter its legs and arms are. */
export interface Limbs {
  head: number;
  legs: number;
  arms: number;
}
const at = (n: string): number => frame.bones.indexOf(n),
  SKULL = ["head", "lid_l", "lid_r"].map(at);
/** What becomes of every part of a resting body in another shape, bone by bone. The pieces meet at the joints, and its feet stay on the ground. */
const shaped = (rest: readonly Vector3[], { head, legs, arms }: Limbs): Matrix4[] => {
  const hip = rest[at("thigh_l")].y,
    sinks = (hip - rest[at("foot_l")].y) * (1 - legs),
    out = rest.map(() => new Matrix4().makeTranslation(0, -sinks, 0)),
    about = (p: Vector3, m: Matrix4): Matrix4 =>
      new Matrix4()
        .makeTranslation(p.x, p.y, p.z)
        .multiply(m)
        .multiply(new Matrix4().makeTranslation(-p.x, -p.y, -p.z));
  for (const k of SKULL) out[k].multiply(about(rest[at("head")], new Matrix4().makeScale(head, head, head)));
  for (const s of ["l", "r"]) {
    for (const n of ["thigh", "calf"])
      out[at(`${n}_${s}`)].multiply(about(new Vector3(0, hip, 0), new Matrix4().makeScale(1, legs, 1)));
    out[at(`foot_${s}`)].identity();
    const shoulder = rest[at(`upperarm_${s}`)],
      along = rest[at(`hand_${s}`)].clone().sub(shoulder),
      long = along.length(),
      { x, y, z } = along.normalize(),
      k = arms - 1,
      less = about(
        shoulder,
        new Matrix4().set(
          1 + k * x * x,
          k * x * y,
          k * x * z,
          0,
          k * x * y,
          1 + k * y * y,
          k * y * z,
          0,
          k * x * z,
          k * y * z,
          1 + k * z * z,
          0,
          0,
          0,
          0,
          1,
        ),
      );
    for (const n of ["upperarm", "lowerarm"]) out[at(`${n}_${s}`)].multiply(less);
    out[at(`hand_${s}`)].multiply(new Matrix4().makeTranslation(x * long * k, y * long * k, z * long * k));
  }
  return out;
};
const build = (bones: Bones, grown: number, shape: Limbs | null): Build => {
  const { turn, ...own2 } =
      bones === "his"
        ? { ...frame.his, turn: frame.turn.map((): [number, number, number, number] => [0, 0, 0, 1]) }
        : bones === "hers"
          ? { ...frame.hers, turn: frame.turn }
          : frame[bones],
    forms = shape && shaped(own2.rest.map(point), shape),
    moved = (p: readonly number[], k: number): [number, number, number] =>
      forms ? point(p).applyMatrix4(forms[k]).toArray() : [p[0], p[1], p[2]];
  const side = {
    rest: own2.rest.map(moved),
    palm: own2.palm.map((p, k) => moved(p, at(k ? "hand_r" : "hand_l"))),
    eye: moved(own2.eye, at("head")),
  };
  const fit = fitting({ bones: frame.bones, above: frame.above, turn, his: frame.his, hers: side }, grown),
    rest = side.rest.map(point),
    back = turn.map((q) => new Quaternion(...q).invert()),
    small = new Vector3().setScalar(1 / grown),
    into = new Matrix4();
  const shapes = (row: Float32Array): void => {
    forms?.forEach((form, k) => {
      const o = k * 12,
        e = into
          .set(
            row[o],
            row[o + 1],
            row[o + 2],
            row[o + 3],
            row[o + 4],
            row[o + 5],
            row[o + 6],
            row[o + 7],
            row[o + 8],
            row[o + 9],
            row[o + 10],
            row[o + 11],
            0,
            0,
            0,
            1,
          )
          .multiply(form).elements;
      for (let r = 0; r < 3; r += 1) for (let c = 0; c < 4; c += 1) row[o + r * 4 + c] = e[c * 4 + r];
    });
  };
  const shifts = his.map((a, k) => {
    const m = new Matrix4().compose(
      rest[k].clone().sub(a.clone().applyQuaternion(back[k]).divideScalar(grown)),
      back[k],
      small,
    );
    return forms ? m.premultiply(forms[k].clone().invert()) : m;
  });
  return {
    rewrite: (from, into, first, count, holds) => {
      for (let row = first; row < first + count; row += 1) {
        for (let q = 0; q < WIDE; q += 1) own[q] = DataUtils.fromHalfFloat(from[row * WIDE + q]);
        fit(own, made, holds);
        shapes(made);
        for (let q = 0; q < WIDE; q += 1) into[row * WIDE + q] = DataUtils.toHalfFloat(made[q]);
      }
    },
    refit: (from, into, holds) => {
      fit(from, into, holds);
      shapes(into);
    },
    shiftOf: (bone) => shifts[bone],
    handsOf: (list) =>
      list.map((p, k) => {
        const m = shifts[frame.bones.indexOf(k < 3 ? "hand_l" : "hand_r")];
        return k % 3 ? p.clone().transformDirection(m).multiplyScalar(p.length()) : p.clone().applyMatrix4(m);
      }),
  };
};
const builds = new Map<string, Build>();
/** The build of a body, or null when it is his own and nothing has to be changed. In the poses it is as large as a grown one and gets its `size` when it is drawn, so its steps are as long as its legs; with `real` it is its own size in them already, for a seat and a handlebar that were made for others. `shape` is how a small child differs from the body it has. */
export const buildFor = (bones: Bones, size = 1, real = false, shape: Limbs | null = null): Build | null => {
  const grown = (real ? size : 1) / NATURAL[bones],
    key = `${bones} ${grown.toFixed(4)} ${shape ? `${shape.head} ${shape.legs} ${shape.arms}` : ""}`;
  if (bones === "his" && grown === 1 && !shape) return null;
  const had = builds.get(key) ?? build(bones, grown, shape);
  builds.set(key, had);
  return had;
};
/** The women of full size, who are asked for most. */
const hers = buildFor("hers") as Build;
export const { rewrite, refit, shiftOf, handsOf } = hers;
