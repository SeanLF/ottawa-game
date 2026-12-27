import { DataUtils, Matrix4, Quaternion, Vector3 } from "three";
import type { Jumped, Moved } from "../player/jumper.ts";
import { type Move, much, pictureAt, type Playing, rows } from "./rows.ts";

/** What bake.mjs wrote: a row holds the turns of all bones as seen from the ground, and where his hips are. */
export interface Sheet {
  fps: number;
  wide: number;
  acts: Record<string, [first: number, count: number]>;
  bones: string[];
  above: number[];
  rest: number[];
  way: number[];
  hands: number[][];
  thumbs: number[][];
}
/** `aside` and `tilt` lead from where his feet point to where he looks; `own`: he sees it with his own eyes. */
export interface Seen {
  aside: number;
  tilt: number;
  own: boolean;
}
const UP = new Vector3(0, 1, 0),
  LEFT = new Vector3(1, 0, 0),
  RAD = Math.PI / 180,
  /** His arm follows his look only so far, and not at all when he looks at himself from ahead. */ REACHES = 1.1,
  HALF = 0.5;
const followed = (aside: number): number => {
  const far = Math.abs(aside);
  return Math.sign(aside) * Math.min(far, REACHES, Math.max(0, 2 * REACHES - far));
};
const ARM = "(clavicle|upperarm|lowerarm|hand)",
  OF = {
    right: new RegExp(`^${ARM}_r`),
    arms: new RegExp(`^${ARM}`),
    upper: new RegExp(`^(${ARM}|spine|neck|head|lid)`),
    whole: /./,
  } as const;
/** Lays a move over his walk, or over a jump: the bones that it needs follow it, the rest go on. */
export const mixer = ({ fps, wide, acts, bones, above, rest: places }: Sheet, moves: Uint16Array) => {
  const n = bones.length,
    own = Float32Array.from(moves, (v) => DataUtils.fromHalfFloat(v)),
    rest = bones.map((_, k) => new Vector3().fromArray(places, k * 3)),
    gaps = rest.map((p, k) => (above[k] < 0 ? p.clone() : p.clone().sub(rest[above[k]]))),
    arm = bones.map((b) => new RegExp(`^${ARM}`).test(b));
  const takes = Object.fromEntries(
      Object.entries(rows).map(([id, { body }]) => [id, bones.map((b) => OF[body].test(b))]),
    ) as Record<Move, boolean[]>,
    at = bones.map(() => new Vector3()),
    q = new Quaternion(),
    goal = new Quaternion(),
    p = new Vector3(),
    aim = new Quaternion(),
    turn = new Quaternion(),
    m = new Matrix4();
  const out: Jumped = {
    cells: new Float32Array(n * 12),
    turns: bones.map(() => new Quaternion()),
    hips: new Vector3(),
    share: 0,
    sinks: 0,
  };
  return (base: Moved, now: Playing, { aside, tilt, own: sees }: Seen): Jumped => {
    const row = rows[now.id],
      [first, count] = acts[sees && `${now.id}-own` in acts ? `${now.id}-own` : now.id],
      x = pictureAt(now, count, fps),
      low = Math.floor(x),
      f = x - low,
      high = row.loops ? (low + 1) % count : Math.min(count - 1, low + 1),
      share = much(now),
      a = (first + low) * wide,
      b = (first + high) * wide,
      whole = row.body === "whole";
    aim
      .setFromAxisAngle(UP, whole ? 0 : followed(aside))
      .multiply(turn.setFromAxisAngle(LEFT, whole ? 0 : -(sees ? tilt + row.lifts * RAD : tilt * HALF)));
    for (let k = 0; k < n; k += 1) {
      out.turns[k].copy(base.turns[k]);
      if (!takes[now.id][k]) continue;
      goal
        .fromArray(own, a + k * 4)
        .normalize()
        .slerp(q.fromArray(own, b + k * 4).normalize(), f);
      if (arm[k]) goal.premultiply(aim);
      out.turns[k].slerp(goal, share);
    }
    out.hips.copy(base.hips);
    if (whole)
      out.hips.lerp(
        p
          .fromArray(own, a + n * 4)
          .multiplyScalar(1 - f)
          .add(new Vector3().fromArray(own, b + n * 4).multiplyScalar(f)),
        share,
      );
    out.share = base.share;
    out.sinks = base.sinks;
    at[0].copy(out.hips);
    for (let k = 1; k < n; k += 1) at[k].copy(gaps[k]).applyQuaternion(out.turns[above[k]]).add(at[above[k]]);
    for (let k = 0; k < n; k += 1) {
      const e = m.makeRotationFromQuaternion(out.turns[k]).elements,
        t = p.copy(rest[k]).applyQuaternion(out.turns[k]);
      out.cells.set(
        [e[0], e[4], e[8], at[k].x - t.x, e[1], e[5], e[9], at[k].y - t.y, e[2], e[6], e[10], at[k].z - t.z],
        k * 12,
      );
    }
    return out;
  };
};
export type Mixer = ReturnType<typeof mixer>;
