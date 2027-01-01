const HIDDEN = 255,
  LEAST = 2;
const standing = (data: ArrayLike<number>, cut: number): number => {
  let many = 0;
  for (let q = 3; q < data.length; q += 4) if (data[q] >= cut * HIDDEN) many += 1;
  return many;
};
export const holds = (from: ArrayLike<number>, back: ArrayLike<number>, cuts: readonly number[], share: number) =>
  cuts.every((cut) => {
    const was = standing(from, cut),
      room = was * share < LEAST && from.length <= 4 * 64 ? LEAST : was * share;
    return Math.abs(standing(back, cut) - was) <= room;
  });
export const nudged = (
  input: Uint8ClampedArray,
  from: ArrayLike<number>,
  back: ArrayLike<number>,
  cuts: readonly number[],
  by = 1,
): Uint8ClampedArray => {
  const out = new Uint8ClampedArray(input);
  for (let q = 3; q < out.length; q += 4)
    if (cuts.some((cut) => from[q] >= cut * HIDDEN !== back[q] >= cut * HIDDEN))
      out[q] = input[q] + from[q] - back[q] + by * Math.sign(from[q] - back[q]);
  return out;
};
