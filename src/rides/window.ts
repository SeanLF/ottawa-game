import { Matrix4, type Vector3 } from "three";
import type { Harm, Pane } from "../harm/harm.ts";
import { WHOLE } from "../harm/harm.ts";

/** A side window is at least so far from the middle, so long and so high, in metres. */
const ASIDE = 0.3,
  LONG = 0.35,
  HIGH = 0.3,
  /** His shoulder over the sill, and how far it is inside with the gun down, outside with his arm straight out, and further out when the arm goes along the car. */ OVER = 0.24,
  INSIDE = -0.28,
  OUT = -0.04,
  ALONG = 0.22;
const middle = ({ low, high }: Pane, k: number): number => (low[k] + high[k]) / 2;
/** The window beside whoever drives: the front one on the left. -1 where there is none. */
export const beside = (panes: readonly Pane[]): number =>
  panes.reduce(
    (best, p, k) =>
      middle(p, 0) > ASIDE &&
      p.high[2] - p.low[2] > LONG &&
      p.high[1] - p.low[1] > HIGH &&
      p.high[0] - p.low[0] < LONG &&
      (best < 0 || middle(p, 2) > middle(panes[best], 2))
        ? k
        : best,
    -1,
  );
/** Where the shoulder of the arm is in the car, to the left, up and ahead. `raised` goes from 0 to 1, `aside` is how far to the left of straight ahead he points. */
export const shoulderAt = (pane: Pane, raised: number, aside: number): [number, number, number] => [
  pane.high[0] + INSIDE + (OUT - INSIDE + ALONG * Math.abs(Math.cos(aside))) * raised,
  Math.min(pane.low[1] + OVER, middle(pane, 1)),
  middle(pane, 2),
];
const move = new Matrix4();
/** The place of his mirror image in the car, so that the shoulder of his right arm, `own` in the space of his figure, comes to `to` in the car. */
export const mirrored = (
  into: Matrix4,
  place: Matrix4,
  own: Vector3,
  [left, up, ahead]: readonly [number, number, number],
): Matrix4 =>
  into
    .copy(place)
    .multiply(move.makeScale(-1, 1, 1))
    .multiply(move.makeTranslation(-left - own.x, up - own.y, ahead - own.z));
/** The same car with that window down. It stays the same thing as long as the car does, so nothing is drawn anew. */
export const lowered = (): ((harm: Harm | undefined, pane: number) => Harm) => {
  let was: Harm | undefined,
    open: Harm | null = null;
  return (harm, pane) => {
    if (!open || was !== harm) {
      was = harm;
      open = { ...(harm ?? WHOLE), open: 1 << pane };
    }
    return open;
  };
};
