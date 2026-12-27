import { DataUtils, Quaternion, Vector3 } from "three";
import { cellsOf, frame, LIMBS, type Limb, type Placed, piecesOf, placed, type Root, strung } from "../physics/body.ts";
import type { Drawn } from "../player/leaps.ts";
import type { Turned } from "./rules.ts";

const SORT = "Male_Adult",
  HERE: Root = { x: 0, y: 0, z: 0, turn: 0, size: 1 },
  FULL = 0.995,
  /** So much of the way to each other his feet come when he draws them up, and so far over he bends to reach his deck. */ NARROW = 0.4,
  BOWS = 1.05,
  SOFT = 0.35,
  of = (l: Limb): number => LIMBS.indexOf(l);
const pieces = placed(),
  top = new Vector3(),
  mid = new Vector3(),
  end = new Vector3(),
  goal = new Vector3(),
  way = new Vector3(),
  pole = new Vector3(),
  old = new Vector3(),
  bent3 = new Vector3(),
  across = new Vector3(),
  q = new Quaternion(),
  feet = { l: new Vector3(), r: new Vector3() },
  stood = { l: new Vector3(), r: new Vector3() },
  soles = { l: new Float32Array(12), r: new Float32Array(12) };
/** Two bones that end at `goal`; the joint between them goes where it already bends, or to `out` when they are straight. */
const reaches = (
  high: Placed,
  low: Placed,
  names: readonly [string, string, string],
  to: Vector3,
  out: Vector3,
): void => {
  const f = frame(SORT),
    [a, b, c] = names.map((n) => f.at(n)),
    long = b.distanceTo(a),
    short = c.distanceTo(b);
  top.copy(high.at);
  mid.copy(low.at);
  end.copy(c).sub(b).applyQuaternion(low.turn).add(mid);
  way.copy(to).sub(top);
  const far = Math.min(way.length(), (long + short) * FULL);
  way.normalize();
  pole.copy(mid).sub(top);
  pole.addScaledVector(way, -pole.dot(way));
  if (pole.lengthSq() < 1e-6) pole.copy(out).addScaledVector(way, -out.dot(way));
  pole.normalize();
  const along = (long * long + far * far - short * short) / (2 * far);
  bent3
    .copy(top)
    .addScaledVector(way, along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, long * long - along * along)));
  high.turn.premultiply(
    q.setFromUnitVectors(old.copy(mid).sub(top).normalize(), pole.copy(bent3).sub(top).normalize()),
  );
  low.turn.premultiply(
    q.setFromUnitVectors(
      old.copy(end).sub(mid).normalize(),
      pole.copy(way).multiplyScalar(far).add(top).sub(bent3).normalize(),
    ),
  );
};
const AHEAD = new Vector3(0, 0, 1),
  BACK = new Vector3(0, 0, -1);
export interface Bent {
  /** Feet up under his hips, in metres. */ tucks: number /** How much of the way his hand is to the deck. */;
  reach: number /** How far the front of the deck is up, in radians, about this far behind its middle, and where the front of the deck is from him. */;
  pitch?: number;
  tail?: number;
  nose?: readonly [x: number, z: number];
}
/** Draws his feet up under him and nearer to each other, lets them follow a deck that is tilted, and bends him down to take hold of it. His cells are changed in place. */
export const tuck = (cells: Float32Array, { tucks, reach, pitch = 0, tail = 0, nose = [0, 1] }: Bent): void => {
  if (tucks <= 0 && !reach && !pitch) return;
  const f = frame(SORT);
  piecesOf(SORT, cells, HERE, pieces);
  for (const s of ["l", "r"] as const) {
    const calf = pieces[of(`calf_${s}`)];
    feet[s]
      .copy(f.at(`foot_${s}`))
      .sub(f.at(`calf_${s}`))
      .applyQuaternion(calf.turn)
      .add(calf.at);
    stood[s].copy(feet[s]);
    const o = f.bones.indexOf(`foot_${s}`) * 12;
    for (let k = 0; k < 12; k += 1) soles[s][k] = cells[o + k];
  }
  const share = Math.min(1, tucks / SOFT) * NARROW * 0.5,
    mx = feet.r.x - feet.l.x,
    mz = feet.r.z - feet.l.z;
  feet.l.x += mx * share;
  feet.l.z += mz * share;
  feet.r.x -= mx * share;
  feet.r.z -= mz * share;
  for (const s of ["l", "r"] as const) {
    const on = feet[s];
    on.y += tucks + (pitch ? (on.x * nose[0] + on.z * nose[1] + tail) * Math.tan(pitch) : 0);
    reaches(pieces[of(`thigh_${s}`)], pieces[of(`calf_${s}`)], [`thigh_${s}`, `calf_${s}`, `foot_${s}`], on, AHEAD);
  }
  if (reach) {
    across.set(1, 0, 0).applyQuaternion(pieces[of("chest")].turn).setY(0).normalize();
    q.setFromAxisAngle(across, BOWS * reach);
    for (const l of ["chest", "upperarm_l", "lowerarm_l", "upperarm_r", "lowerarm_r"] as const)
      pieces[of(l)].turn.premultiply(q);
    pieces[of("head")].turn.premultiply(q.setFromAxisAngle(across, BOWS * reach * 0.45));
  }
  strung(SORT, 1, pieces);
  if (reach) {
    const low = pieces[of("lowerarm_r")];
    goal.copy(f.at("hand_r")).sub(f.at("lowerarm_r")).applyQuaternion(low.turn).add(low.at);
    old.copy(feet.l).add(feet.r).multiplyScalar(0.5);
    across.set(0, 0, 1).applyQuaternion(pieces[of("pelvis")].turn).setY(0).normalize();
    old.addScaledVector(across, 0.2).setY(old.y - 0.02);
    goal.lerp(old, reach);
    reaches(pieces[of("upperarm_r")], low, ["upperarm_r", "lowerarm_r", "hand_r"], goal, BACK);
    strung(SORT, 1, pieces);
  }
  cellsOf(SORT, pieces, HERE, cells);
  /** His soles stay as they were, or they would go through what he stands on. */
  for (const s of ["l", "r"] as const) {
    const o = f.bones.indexOf(`foot_${s}`) * 12,
      way3 = feet[s].sub(stood[s]);
    for (let k = 0; k < 12; k += 1) cells[o + k] = soles[s][k];
    cells[o + 3] += way3.x;
    cells[o + 7] += way3.y;
    cells[o + 11] += way3.z;
  }
};
/** For whoever stands on a ride: his row of the table with his knees up, or null when no trick bends him. The table is read once. */
export const bent = (table: string, bones: number) => {
  const cells = new Float32Array(bones * 12),
    drawn: Drawn<Quaternion, Vector3> = { cells, turns: [], hips: new Vector3(), share: 1, sinks: 0 };
  let rows: Uint16Array | null = null;
  fetch(`/models/folk/${table.includes(".") ? table : `${table}.bones`}`)
    .then((r) => r.arrayBuffer())
    .then((b) => {
      rows = new Uint16Array(b);
    })
    .catch((e: unknown) => {
      console.warn(`no knees in ${table}`, String(e));
    });
  return (row: number, trick: Turned | null | undefined, more: Partial<Bent> = {}): typeof drawn | null => {
    if (!rows || !trick || !(trick.tucks > 0 || trick.reach || more.pitch)) return null;
    for (let k = 0, o = row * bones * 12; k < cells.length; k += 1) cells[k] = DataUtils.fromHalfFloat(rows[o + k]);
    tuck(cells, { tucks: trick.tucks, reach: trick.reach, ...more });
    return drawn;
  };
};
