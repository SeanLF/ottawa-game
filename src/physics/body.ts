import { Quaternion, Vector3 } from "three";
import table from "./skeletons.json" with { type: "json" };

export type Sort = keyof typeof table;
export type Limb =
  | "pelvis"
  | "chest"
  | "head"
  | "upperarm_l"
  | "lowerarm_l"
  | "upperarm_r"
  | "lowerarm_r"
  | "thigh_l"
  | "calf_l"
  | "thigh_r"
  | "calf_r";
type Triple = readonly [number, number, number];
/** One stiff piece of a body. `bone` tells where it is and `from` is the joint it is held at. `boxes`: rounded boxes, by their middle from that joint and half their size; `rods`: from where to where, and how thick. `on` and `joint`: on which piece it hangs and where. A `hinge` bends between two angles, a `cone` lets a joint swing so far, in radians. */
interface Piece {
  bone: string;
  from: string;
  heavy: number;
  boxes?: readonly { at: Triple; half: Triple }[];
  rods?: readonly { a: string | Triple; b: string | Triple; thick: number }[];
  on?: Limb;
  joint?: string;
  hinge?: readonly [least: number, most: number, forward: 1 | -1];
  cone?: number;
}
const HAND: Triple = [0, 0, 0.15],
  TOE: Triple = [0, -0.05, 0.13];
const arm = (s: "l" | "r"): Record<string, Piece> => ({
  [`upperarm_${s}`]: {
    bone: `upperarm_${s}`,
    from: `upperarm_${s}`,
    heavy: 2.5,
    rods: [{ a: `upperarm_${s}`, b: `lowerarm_${s}`, thick: 0.048 }],
    on: "chest",
    joint: `upperarm_${s}`,
    cone: 1.5,
  },
  [`lowerarm_${s}`]: {
    bone: `lowerarm_${s}`,
    from: `lowerarm_${s}`,
    heavy: 2,
    rods: [
      { a: `lowerarm_${s}`, b: `hand_${s}`, thick: 0.04 },
      { a: `hand_${s}`, b: HAND, thick: 0.03 },
    ],
    on: `upperarm_${s}`,
    joint: `lowerarm_${s}`,
    hinge: [-0.35, 2, 1],
  },
});
const leg = (s: "l" | "r"): Record<string, Piece> => ({
  [`thigh_${s}`]: {
    bone: `thigh_${s}`,
    from: `thigh_${s}`,
    heavy: 8,
    rods: [{ a: `thigh_${s}`, b: `calf_${s}`, thick: 0.068 }],
    on: "pelvis",
    joint: `thigh_${s}`,
    cone: 1.25,
  },
  [`calf_${s}`]: {
    bone: `calf_${s}`,
    from: `calf_${s}`,
    heavy: 4.5,
    rods: [
      { a: `calf_${s}`, b: `foot_${s}`, thick: 0.052 },
      { a: `foot_${s}`, b: TOE, thick: 0.04 },
    ],
    on: `thigh_${s}`,
    joint: `calf_${s}`,
    hinge: [-0.05, 2.3, -1],
  },
});
export const PIECES = {
  pelvis: { bone: "pelvis", from: "pelvis", heavy: 14, boxes: [{ at: [0, 0.04, 0], half: [0.15, 0.1, 0.1] }] },
  chest: {
    bone: "spine_05",
    from: "spine_03",
    heavy: 24,
    boxes: [{ at: [0, 0.13, 0.01], half: [0.16, 0.17, 0.11] }],
    on: "pelvis",
    joint: "spine_02",
    cone: 0.6,
  },
  head: {
    bone: "head",
    from: "head",
    heavy: 5,
    rods: [{ a: [0, 0.04, 0.02], b: [0, 0.12, 0.03], thick: 0.09 }],
    on: "chest",
    joint: "neck_01",
    cone: 0.7,
  },
  ...arm("l"),
  ...arm("r"),
  ...leg("l"),
  ...leg("r"),
} as unknown as Record<Limb, Piece>;
export const LIMBS = Object.keys(PIECES) as Limb[];
/** Which piece moves each bone; between two of them it takes a share of both, so the waist and the neck bend softly. */
const FOLLOWS: Record<string, Limb | readonly [Limb, Limb, number]> = {
  pelvis: "pelvis",
  spine_01: ["pelvis", "chest", 0.25],
  spine_02: ["pelvis", "chest", 0.5],
  spine_03: ["pelvis", "chest", 0.8],
  spine_04: "chest",
  spine_05: "chest",
  neck_01: ["chest", "head", 0.35],
  neck_02: ["chest", "head", 0.7],
  head: "head",
  lid_l: "head",
  lid_r: "head",
  clavicle_l: "chest",
  clavicle_r: "chest",
  upperarm_l: "upperarm_l",
  lowerarm_l: "lowerarm_l",
  hand_l: "lowerarm_l",
  upperarm_r: "upperarm_r",
  lowerarm_r: "lowerarm_r",
  hand_r: "lowerarm_r",
  thigh_l: "thigh_l",
  calf_l: "calf_l",
  foot_l: "calf_l",
  thigh_r: "thigh_r",
  calf_r: "calf_r",
  foot_r: "calf_r",
};
/** Where a piece is held and how it is turned from the body that stands with its bones at rest. Scene metres: x east, y up, z south. */
export interface Placed {
  at: Vector3;
  turn: Quaternion;
}
export const placed = (): Placed[] => LIMBS.map(() => ({ at: new Vector3(), turn: new Quaternion() }));
/** Where somebody is drawn from: his feet, the way he faces as a turn about the vertical, and his size. */
export interface Root {
  x: number;
  y: number;
  z: number;
  turn: number;
  size: number;
}
export interface Frame {
  bones: readonly string[];
  at: (bone: string) => Vector3 /** The joint each piece is held at. */;
  holds: readonly Vector3[] /** The joint it hangs from. */;
  joints: readonly (Vector3 | null)[];
  end: (limb: Limb, p: string | Triple) => Vector3;
}
const UP = new Vector3(0, 1, 0),
  frames = new Map<Sort, Frame>();
/** The joints of one skeleton of size 1, in metres. */
export const frame = (sort: Sort): Frame => {
  const had = frames.get(sort);
  if (had) return had;
  const own = table[sort] as Record<string, number[]>,
    at = (bone: string): Vector3 => new Vector3().fromArray(own[bone]);
  const made: Frame = {
    bones: Object.keys(own),
    at,
    holds: LIMBS.map((l) => at(PIECES[l].from)),
    joints: LIMBS.map((l) => {
      const { joint } = PIECES[l];
      return joint ? at(joint) : null;
    }),
    end: (limb, p) => {
      if (typeof p === "string") return at(p);
      if (p === HAND) {
        const s = limb.slice(-1),
          hand = at(`hand_${s}`),
          way = hand
            .clone()
            .sub(at(`lowerarm_${s}`))
            .normalize();
        return hand.addScaledVector(way, HAND[2]);
      }
      return (p === TOE ? at(`foot_${limb.slice(-1)}`) : at(PIECES[limb].from)).add(new Vector3(...p));
    },
  };
  frames.set(sort, made);
  return made;
};
const q = new Quaternion(),
  r = new Quaternion(),
  v = new Vector3(),
  w = new Vector3(),
  u = new Vector3();
/** The pieces of somebody as his bones stand now: `cells` has twelve numbers for each bone, three rows of a matrix that takes the resting body to where it is. */
export const piecesOf = (sort: Sort, cells: ArrayLike<number>, root: Root, into: Placed[]): void => {
  const f = frame(sort);
  q.setFromAxisAngle(UP, root.turn);
  LIMBS.forEach((limb, i) => {
    const o = f.bones.indexOf(PIECES[limb].bone) * 12,
      { x, y, z } = f.holds[i],
      one = into[i],
      m = [
        cells[o],
        cells[o + 1],
        cells[o + 2],
        cells[o + 4],
        cells[o + 5],
        cells[o + 6],
        cells[o + 8],
        cells[o + 9],
        cells[o + 10],
      ];
    one.at
      .set(
        m[0] * x + m[1] * y + m[2] * z + cells[o + 3],
        m[3] * x + m[4] * y + m[5] * z + cells[o + 7],
        m[6] * x + m[7] * y + m[8] * z + cells[o + 11],
      )
      .multiplyScalar(root.size)
      .applyQuaternion(q);
    one.at.set(one.at.x + root.x, one.at.y + root.y, one.at.z + root.z);
    turnOf(m, one.turn).premultiply(q);
  });
};
/** The turn in a matrix given by its rows. */
const turnOf = (m: readonly number[], to: Quaternion): Quaternion => {
  const [a, b, c, d, e, f, g, h, i] = m,
    sum = a + e + i;
  if (sum > 0) {
    const s = 0.5 / Math.sqrt(sum + 1);
    return to.set((h - f) * s, (c - g) * s, (d - b) * s, 0.25 / s).normalize();
  }
  if (a > e && a > i) {
    const s = 2 * Math.sqrt(1 + a - e - i);
    return to.set(0.25 * s, (b + d) / s, (c + g) / s, (h - f) / s).normalize();
  }
  if (e > i) {
    const s = 2 * Math.sqrt(1 + e - a - i);
    return to.set((b + d) / s, 0.25 * s, (f + h) / s, (c - g) / s).normalize();
  }
  const s = 2 * Math.sqrt(1 + i - a - e);
  return to.set((c + g) / s, (f + h) / s, 0.25 * s, (d - b) / s).normalize();
};
/** Where a joint of the resting body is now, by the piece that it moves with. */
const moved = (f: Frame, pieces: readonly Placed[], i: number, rest: Vector3, size: number, to: Vector3): Vector3 =>
  to.copy(rest).sub(f.holds[i]).multiplyScalar(size).applyQuaternion(pieces[i].turn).add(pieces[i].at);
/** Where a point of the resting body is now that goes with this bone, by the bones as they are drawn. */
export const pointOf = (
  cells: ArrayLike<number>,
  { x, y, z, turn, size }: Root,
  bone: keyof typeof table.Male_Adult,
  [px, py, pz]: readonly number[],
  at = new Vector3(),
): Vector3 => {
  const o = Object.keys(table.Male_Adult).indexOf(bone) * 12;
  at.set(
    cells[o] * px + cells[o + 1] * py + cells[o + 2] * pz + cells[o + 3],
    cells[o + 4] * px + cells[o + 5] * py + cells[o + 6] * pz + cells[o + 7],
    cells[o + 8] * px + cells[o + 9] * py + cells[o + 10] * pz + cells[o + 11],
  );
  at.multiplyScalar(size).applyAxisAngle(UP, turn);
  return at.set(at.x + x, at.y + y, at.z + z);
};
/** Where his hips are. */
export const hipsOf = (cells: ArrayLike<number>, root: Root): Vector3 =>
  pointOf(cells, root, "pelvis", table.Male_Adult.pelvis);
export const CHEST_AT: readonly number[] = table.Male_Adult.spine_05;
const follows = new Map<string, { a: number; b: number; share: number }>(
    Object.entries(FOLLOWS).map(([bone, by]) => [
      bone,
      typeof by === "string"
        ? { a: LIMBS.indexOf(by), b: -1, share: 0 }
        : { a: LIMBS.indexOf(by[0]), b: LIMBS.indexOf(by[1]), share: by[2] },
    ]),
  ),
  rests = new Map<Sort, Vector3[]>();
/** The other way round: all bones of him, seen from the root, as the crowd and the player draw them. */
export const cellsOf = (sort: Sort, pieces: readonly Placed[], root: Root, out: Float32Array, from = 0): void => {
  const f = frame(sort),
    at = rests.get(sort) ?? f.bones.map((b) => f.at(b)),
    { size } = root;
  rests.set(sort, at);
  q.setFromAxisAngle(UP, -root.turn);
  f.bones.forEach((bone, k) => {
    const { a, b, share } = follows.get(bone)!,
      rest = at[k];
    r.copy(pieces[a].turn);
    moved(f, pieces, a, rest, size, v);
    if (b >= 0) {
      r.slerp(pieces[b].turn, share);
      v.lerp(moved(f, pieces, b, rest, size, w), share);
    }
    r.premultiply(q);
    v.set(v.x - root.x, v.y - root.y, v.z - root.z)
      .applyQuaternion(q)
      .multiplyScalar(1 / size);
    const { x, y, z, w: s } = r,
      o = from + k * 12,
      m = [
        1 - 2 * (y * y + z * z),
        2 * (x * y - z * s),
        2 * (x * z + y * s),
        2 * (x * y + z * s),
        1 - 2 * (x * x + z * z),
        2 * (y * z - x * s),
        2 * (x * z - y * s),
        2 * (y * z + x * s),
        1 - 2 * (x * x + y * y),
      ],
      p = [v.x, v.y, v.z];
    for (let n = 0; n < 3; n += 1) {
      out[o + n * 4] = m[n * 3];
      out[o + n * 4 + 1] = m[n * 3 + 1];
      out[o + n * 4 + 2] = m[n * 3 + 2];
      out[o + n * 4 + 3] = p[n] - m[n * 3] * rest.x - m[n * 3 + 1] * rest.y - m[n * 3 + 2] * rest.z;
    }
  });
};
/** Puts the pieces together again from the hips outward, after only their turns and the hips were changed. */
export const strung = (sort: Sort, size: number, pieces: Placed[]): void => {
  const f = frame(sort);
  LIMBS.forEach((limb, i) => {
    const joint = f.joints[i],
      { on } = PIECES[limb];
    if (!joint || !on) return;
    moved(f, pieces, LIMBS.indexOf(on), joint, size, u);
    pieces[i].at.copy(f.holds[i]).sub(joint).multiplyScalar(size).applyQuaternion(pieces[i].turn).add(u);
  });
};
