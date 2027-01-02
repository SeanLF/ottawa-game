import type { Quaternion, Vector3 } from "three";

interface Rigging {
  turns: Quaternion[];
  hips: Vector3;
}
interface Posed extends Rigging {
  at: Vector3[];
}
export const chainPose = (
  above: readonly number[],
  rest: readonly Vector3[],
  turns: Quaternion[],
  hips: Vector3,
): Posed => {
  const at: Vector3[] = [];
  turns.forEach((_, k) =>
    at.push(
      above[k] < 0
        ? hips.clone()
        : rest[k].clone().sub(rest[above[k]]).applyQuaternion(turns[above[k]]).add(at[above[k]]),
    ),
  );
  return { turns, hips, at };
};
