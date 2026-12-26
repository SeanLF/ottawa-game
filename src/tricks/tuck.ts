import { Quaternion, Vector3 } from "three";
import { cellsOf, frame, LIMBS, type Limb, piecesOf, placed, type Root, strung } from "../physics/body.ts";

const SORT = "Male_Adult", HERE: Root = { x: 0, y: 0, z: 0, turn: 0, size: 1 }, FULL = 0.995, of = (l: Limb): number => LIMBS.indexOf(l);
const pieces = placed(), hip = new Vector3(), knee = new Vector3(), foot = new Vector3(), goal = new Vector3(), way = new Vector3(), pole = new Vector3(), old = new Vector3(), next = new Vector3(), q = new Quaternion();
/** Draws his feet up by so many metres under his hips; the knees go where they already bend. His cells are changed in place. */
export const tuck = (cells: Float32Array, by: number): void => {
  if (by <= 0) return;
  const f = frame(SORT);
  piecesOf(SORT, cells, HERE, pieces);
  for (const s of ["l", "r"] as const) {
    const thigh = pieces[of(`thigh_${s}`)], calf = pieces[of(`calf_${s}`)], long = f.at(`calf_${s}`).distanceTo(f.at(`thigh_${s}`)), short = f.at(`foot_${s}`).distanceTo(f.at(`calf_${s}`));
    hip.copy(thigh.at);
    knee.copy(calf.at);
    foot.copy(f.at(`foot_${s}`)).sub(f.at(`calf_${s}`)).applyQuaternion(calf.turn).add(knee);
    goal.copy(foot);
    goal.y += by;
    way.copy(goal).sub(hip);
    const far = Math.min(way.length(), (long + short) * FULL);
    way.normalize();
    pole.copy(knee).sub(hip);
    pole.addScaledVector(way, -pole.dot(way));
    if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1).addScaledVector(way, -way.z);
    pole.normalize();
    const along = (long * long + far * far - short * short) / (2 * far), bent = next.copy(hip).addScaledVector(way, along).addScaledVector(pole, Math.sqrt(Math.max(0, long * long - along * along)));
    thigh.turn.premultiply(q.setFromUnitVectors(old.copy(knee).sub(hip).normalize(), goal.copy(bent).sub(hip).normalize()));
    const ends = way.multiplyScalar(far).add(hip).sub(bent).normalize();
    calf.turn.premultiply(q.setFromUnitVectors(old.copy(foot).sub(knee).normalize(), ends));
  }
  strung(SORT, 1, pieces);
  cellsOf(SORT, pieces, HERE, cells);
};
