import { Matrix4, type Vector3 } from "three";
import type { Harm, Pane } from "../../life/damage/dents-and-panes.ts";
import { WHOLE } from "../../life/damage/dents-and-panes.ts";

const ASIDE = 0.3,
  LONG = 0.35,
  HIGH = 0.3,
  OVER = 0.24,
  INSIDE = -0.28,
  OUT = -0.04,
  ALONG = 0.22;
const middle = ({ low, high }: Pane, k: number): number => (low[k] + high[k]) / 2;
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
export const shoulderAt = (pane: Pane, raised: number, aside: number): [number, number, number] => [
  pane.high[0] + INSIDE + (OUT - INSIDE + ALONG * Math.abs(Math.cos(aside))) * raised,
  Math.min(pane.low[1] + OVER, middle(pane, 1)),
  middle(pane, 2),
];
const move = new Matrix4();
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
