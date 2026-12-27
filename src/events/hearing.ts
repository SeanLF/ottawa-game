import type { Vector3 } from "three";

const SPEED = 343,
  HALF = 420;
/** So long the sound of what is farthest away is still on its way. */
export const FAR = 3200,
  LATE = FAR / SPEED;
/** When that was let out which reaches this ear at `t`, and from how far: sound needs three seconds for a kilometre. */
export const heardAt = (
  where: (t: number) => Vector3,
  t: number,
  ear: Vector3,
): { from: number; far: number; at: Vector3 } => {
  let from = t,
    far = 0,
    at = where(t);
  for (let k = 0; k < 5; k += 1) {
    far = at.distanceTo(ear);
    from = t - far / SPEED;
    at = where(from);
  }
  return { from, far, at };
};
export const loudness = (far: number): number => Math.max(0, 1 - far / FAR) / (1 + (far / HALF) ** 2);
