export interface Rig {
  bones: ArrayLike<number>;
  joints: ArrayLike<number>;
  shares: ArrayLike<number>;
}
export const posed = (
  list: ArrayLike<number>,
  { bones, joints, shares }: Rig,
  moves: 0 | 1,
): Float32Array<ArrayBuffer> => {
  const out = new Float32Array(list.length);
  for (let k = 0; k < list.length / 3; k += 1)
    for (let q = 0; q < 4; q += 1) {
      const share = shares[k * 4 + q],
        o = joints[k * 4 + q] * 12;
      if (share)
        for (let r = 0; r < 3; r += 1)
          out[k * 3 + r] +=
            share *
            (bones[o + r * 4] * list[k * 3] +
              bones[o + r * 4 + 1] * list[k * 3 + 1] +
              bones[o + r * 4 + 2] * list[k * 3 + 2] +
              bones[o + r * 4 + 3] * moves);
    }
  return out;
};
