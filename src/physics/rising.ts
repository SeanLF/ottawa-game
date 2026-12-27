import { Quaternion, Vector3 } from "three";
import { cellsOf, type Placed, piecesOf, placed, type Root, type Sort, strung } from "./body.ts";

const ROLL = 0.12,
  ahead = new Vector3(),
  between: Placed[] = placed(),
  turned = new Quaternion();
/** Which way his front looks: 1 is up, on his back. */
const front = (p: Placed): number => ahead.set(0, 0, 1).applyQuaternion(p.turn).y;
/** From how he came to lie into the pose that a take begins with: every piece turns on its own way, the hips go across and lift a little when he has to roll over. `share` goes from 0 to 1. */
export const rising = (
  sort: Sort,
  from: ArrayLike<number>,
  lay: Root,
  to: ArrayLike<number>,
  stands: Root,
): ((share: number, out: Float32Array, at?: number) => void) => {
  const a = placed(),
    b = placed();
  piecesOf(sort, from, lay, a);
  piecesOf(sort, to, stands, b);
  const roll = Math.max(0, Math.min(1, (front(b[0]) - front(a[0])) / 2));
  return (share, out, at = 0) => {
    const t = Math.max(0, Math.min(1, share)),
      k = t * t * (3 - 2 * t);
    between.forEach((p, i) => {
      p.turn.copy(turned.copy(a[i].turn).slerp(b[i].turn, k));
    });
    between[0].at.copy(a[0].at).lerp(b[0].at, k).y += Math.sin(Math.PI * t) * ROLL * roll;
    strung(sort, stands.size, between);
    cellsOf(sort, between, stands, out, at);
  };
};
