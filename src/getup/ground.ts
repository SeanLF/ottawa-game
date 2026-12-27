import { Vector3 } from "three";
import { frame, LIMBS, PIECES, placed, piecesOf, type Sort } from "../physics/body.ts";

const all = placed(),
  HERE = { x: 0, y: 0, z: 0, turn: 0, size: 1 },
  v = new Vector3(),
  SKIN = 0.035,
  FEET = ["foot_l", "foot_r"] as const,
  /** From the ankle to the tip of the shoe and to its heel. */ SHOE = [
    [0, -0.05, 0.13],
    [0, -0.05, -0.03],
  ] as const,
  SOLE = 0.035;
/** How far the lowest part of him is over the ground, by the rounded boxes and rods that the physics lets him fall with. Hands count to the wrist, because they lie flat, and feet as they are turned. */
export const lowest = (sort: Sort, cells: ArrayLike<number>): number => {
  const f = frame(sort);
  let least = Infinity;
  piecesOf(sort, cells, HERE, all);
  LIMBS.forEach((limb, i) => {
    const { boxes, rods } = PIECES[limb],
      { at, turn } = all[i],
      hold = f.holds[i];
    for (const { a, b, thick } of rods ?? [])
      for (const p of [a, b])
        if (typeof p === "string" || limb === "head")
          least = Math.min(least, v.copy(f.end(limb, p)).sub(hold).applyQuaternion(turn).y + at.y - thick);
    for (const { at: mid, half } of boxes ?? [])
      for (let k = 0; k < 8; k += 1)
        least = Math.min(
          least,
          v
            .set(
              mid[0] + (k & 1 ? 1 : -1) * (half[0] - SKIN),
              mid[1] + (k & 2 ? 1 : -1) * (half[1] - SKIN),
              mid[2] + (k & 4 ? 1 : -1) * (half[2] - SKIN),
            )
            .applyQuaternion(turn).y +
            at.y -
            SKIN,
        );
  });
  for (const foot of FEET) {
    const o = f.bones.indexOf(foot) * 12,
      at = f.at(foot);
    for (const [x, y, z] of SHOE)
      least = Math.min(
        least,
        cells[o + 4] * (at.x + x) + cells[o + 5] * (at.y + y) + cells[o + 6] * (at.z + z) + cells[o + 7] - SOLE,
      );
  }
  return least;
};
