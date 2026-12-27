import { Matrix4, Quaternion, Vector3 } from "three";
import raw from "./frame.json" with { type: "json" };

type Three = [number, number, number];
interface Side {
  rest: Three[] /** Where a hand holds something, left and right. */;
  palm: Three[];
  eye: Three;
}
export interface Frame {
  bones: string[] /** The bone that each one hangs on, -1 for the hips. */;
  above: number[] /** Her resting pose against his, bone by bone. */;
  turn: [number, number, number, number][];
  his: Side;
  hers: Side;
}
/** The children have the same bones too, a girl and a boy, each with its own resting pose against his. */
export const frame = raw as unknown as Frame & Record<"girl" | "boy", Side & Pick<Frame, "turn">>;
/** Every table of poses was made for the men, who all share one skeleton. The women share another, with shorter arms and a shorter back. */
export const isHers = (person: string): boolean => person.startsWith("Female");
/** How far she leans so that her hands arrive, how far a shoulder comes forward for it, and what is left of an arm that is quite straight. */
const LEANS = 0.46,
  SHRUGS = 0.3,
  STRAIGHT = 0.995,
  ROUNDS = 10,
  PIVOT = 1;
const point = (p: readonly number[]): Vector3 => new Vector3(p[0], p[1], p[2]),
  smooth = (a: number, b: number, v: number): number => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
/** Puts one row of his poses on her: every bone is turned as his is, her feet stand where his stand, and with `holds` her hands are where his are. Both rows are twelve numbers a bone, as in the tables. With `grown` her body is made so many times larger on the way. */
export const fitting = ({ bones, above, turn, his, hers }: Frame, grown = 1) => {
  const at = (n: string): number => bones.indexOf(n),
    a = his.rest.map(point),
    b = hers.rest.map((p) => point(p).multiplyScalar(grown)),
    fix = turn.map((q) => new Quaternion(...q)),
    off = b.map((p, k) => (above[k] < 0 ? p.clone() : p.clone().sub(b[above[k]])));
  const legs = ["l", "r"].map((s) => [at(`thigh_${s}`), at(`calf_${s}`), at(`foot_${s}`)] as const),
    arms = ["l", "r"].map((s, k) => ({
      clavicle: at(`clavicle_${s}`),
      limb: [at(`upperarm_${s}`), at(`lowerarm_${s}`), at(`hand_${s}`)] as const,
      his: point(his.palm[k]),
      hers: point(hers.palm[k])
        .multiplyScalar(grown)
        .sub(b[at(`hand_${s}`)]),
    }));
  const under = (top: number): number[] =>
      bones.flatMap((_, k) => {
        for (let up = k; up >= 0; up = above[up]) if (up === top) return [k];
        return [];
      }),
    upper = under(PIVOT),
    sides = arms.map(({ clavicle }) => under(clavicle)),
    kids = legs.map(([, , foot]) => foot);
  const long = (rest: Vector3[], [p, q, r]: readonly [number, number, number]): number =>
    rest[p].distanceTo(rest[q]) + rest[q].distanceTo(rest[r]);
  const was = bones.map(() => new Matrix4()),
    p = bones.map(() => new Vector3()),
    r = bones.map(() => new Quaternion()),
    u = new Vector3(),
    v = new Vector3(),
    w = new Vector3(),
    axis = new Vector3(),
    spin = new Quaternion(),
    goal = new Vector3(),
    way = new Vector3(),
    pivot = new Vector3(),
    targets = arms.map(() => new Vector3()),
    hip = new Vector3();
  const spun = (list: readonly number[], round: Vector3, q: Quaternion): void => {
    for (const k of list) {
      p[k].sub(round).applyQuaternion(q).add(round);
      r[k].premultiply(q);
    }
  };
  /** Bends the middle of a limb until its end can be at `to`, and then turns the whole limb there. */
  const reaches = ([top, mid, end]: readonly [number, number, number], to: Vector3): void => {
    u.copy(p[mid]).sub(p[top]);
    v.copy(p[end]).sub(p[mid]);
    const l1 = u.length(),
      l2 = v.length(),
      far = Math.min((l1 + l2) * 0.9999, Math.max(Math.abs(l1 - l2) * 1.001, to.distanceTo(p[top])));
    axis.crossVectors(u, v);
    if (axis.lengthSq() < 1e-7)
      axis.crossVectors(w.copy(b[mid]).sub(b[top]), goal.copy(b[end]).sub(b[mid])).applyQuaternion(r[top]);
    axis.normalize();
    const want = Math.acos(Math.max(-1, Math.min(1, (far * far - l1 * l1 - l2 * l2) / (2 * l1 * l2))));
    spin.setFromAxisAngle(axis, want - u.angleTo(v));
    r[mid].premultiply(spin);
    v.applyQuaternion(spin);
    spin.setFromUnitVectors(w.copy(u).add(v).normalize(), goal.copy(to).sub(p[top]).normalize());
    r[top].premultiply(spin);
    r[mid].premultiply(spin);
    p[mid].copy(p[top]).add(u.applyQuaternion(spin));
    p[end].copy(p[mid]).add(v.applyQuaternion(spin));
  };
  /** How much is missing until this hand arrives. */
  const lacks = (k: number): number => p[arms[k].limb[0]].distanceTo(targets[k]) - long(b, arms[k].limb) * STRAIGHT;
  return (from: ArrayLike<number>, into: Float32Array, holds: boolean, start = 0): void => {
    for (let k = 0; k < bones.length; k += 1) {
      const o = start + k * 12;
      was[k].set(
        from[o],
        from[o + 1],
        from[o + 2],
        from[o + 3],
        from[o + 4],
        from[o + 5],
        from[o + 6],
        from[o + 7],
        from[o + 8],
        from[o + 9],
        from[o + 10],
        from[o + 11],
        0,
        0,
        0,
        1,
      );
      r[k].setFromRotationMatrix(was[k]).normalize().multiply(fix[k]);
    }
    /** Her legs are longer: she stands higher on straight ones, and sits where he sits. */
    let straight = 0;
    hip.set(0, 0, 0);
    for (const leg of legs) {
      u.copy(a[leg[0]]).applyMatrix4(was[leg[0]]).sub(w.copy(a[leg[2]]).applyMatrix4(was[leg[2]]));
      const share = u.length() / long(a, leg);
      if (share > straight) {
        straight = share;
        hip
          .copy(u)
          .normalize()
          .multiplyScalar(share * (long(b, leg) - long(a, leg)) * smooth(0.78, 0.95, share));
      }
    }
    p[0].copy(a[0]).applyMatrix4(was[0]).add(hip);
    for (let k = 1; k < bones.length; k += 1) p[k].copy(off[k]).applyQuaternion(r[above[k]]).add(p[above[k]]);
    legs.forEach((leg, n) => {
      const foot = kids[n];
      r[foot].setFromRotationMatrix(was[foot]).normalize();
      reaches(leg, way.copy(a[foot]).setY(b[foot].y).applyMatrix4(was[foot]));
    });
    if (holds) {
      arms.forEach(({ limb, his: palm, hers: own }, k) => {
        targets[k].copy(palm).applyMatrix4(was[limb[2]]).sub(u.copy(own).applyQuaternion(r[limb[2]]));
      });
      pivot.copy(p[PIVOT]);
      for (let n = 0, left = LEANS; n < ROUNDS && left > 0.001; n += 1) {
        way.set(0, 0, 0);
        arms.forEach(({ limb }, k) => {
          const more = lacks(k);
          if (more <= 0) return;
          u.copy(p[limb[0]]).sub(pivot);
          const share = more / u.lengthSq();
          way.addScaledVector(u.cross(v.copy(targets[k]).sub(p[limb[0]]).normalize()), share);
        });
        const angle = Math.min(left, way.length());
        if (angle < 1e-4) break;
        spun(upper, pivot, spin.setFromAxisAngle(way.normalize(), angle));
        left -= angle;
      }
      arms.forEach(({ clavicle, limb }, k) => {
        for (let n = 0, left = SHRUGS; n < ROUNDS && left > 0.001; n += 1) {
          const more = lacks(k);
          if (more <= 0) break;
          way.copy(p[limb[0]]).sub(p[clavicle]);
          const reach = way.lengthSq();
          way.cross(v.copy(targets[k]).sub(p[limb[0]]).normalize());
          const angle = Math.min(left, (more * way.length()) / reach);
          if (angle < 1e-4) break;
          spun(sides[k], pivot.copy(p[clavicle]), spin.setFromAxisAngle(way.normalize(), angle));
          left -= angle;
        }
        r[limb[2]].setFromRotationMatrix(was[limb[2]]).normalize().multiply(fix[limb[2]]);
        reaches(limb, targets[k]);
      });
    }
    for (let k = 0; k < bones.length; k += 1) {
      const m = was[k].makeRotationFromQuaternion(r[k]).elements,
        o = k * 12,
        { x, y, z } = b[k],
        { x: X, y: Y, z: Z } = p[k];
      into[o] = m[0] * grown;
      into[o + 1] = m[4] * grown;
      into[o + 2] = m[8] * grown;
      into[o + 3] = X - (m[0] * x + m[4] * y + m[8] * z);
      into[o + 4] = m[1] * grown;
      into[o + 5] = m[5] * grown;
      into[o + 6] = m[9] * grown;
      into[o + 7] = Y - (m[1] * x + m[5] * y + m[9] * z);
      into[o + 8] = m[2] * grown;
      into[o + 9] = m[6] * grown;
      into[o + 10] = m[10] * grown;
      into[o + 11] = Z - (m[2] * x + m[6] * y + m[10] * z);
    }
  };
};
