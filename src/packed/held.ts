const HIDDEN = 255,
  LEAST = 2,
  SMALL = 4 * 12 * 12;
const standing = (data: ArrayLike<number>, cut: number): number => {
  let many = 0;
  for (let q = 3; q < data.length; q += 4) if (data[q] >= cut * HIDDEN) many += 1;
  return many;
};
export const holds = (from: ArrayLike<number>, back: ArrayLike<number>, cuts: readonly number[], share: number) =>
  cuts.every((cut) => {
    const was = standing(from, cut),
      room = was * share < LEAST && from.length <= SMALL ? LEAST : was * share;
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

const linear = (v: number): number => {
  const c = v / HIDDEN;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const shown = (c: number): number => HIDDEN * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const between = (data: ArrayLike<number>, wide: number, x: number, y: number): number[] => {
  const four = [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ].map(([u, v]) => (((y + v) % wide) * wide + ((x + u) % wide)) * 4);
  return [0, 1, 2, 3].map((c) => {
    const sum = four.reduce((all, q) => all + (c < 3 ? linear(data[q + c]) : data[q + c]), 0) / four.length;
    return c < 3 ? shown(sum) : sum;
  });
};
export const filtered = (
  from: ArrayLike<number>,
  back: ArrayLike<number>,
  wide: number,
  cut: number,
): { db: number; off: number } => {
  let square = 0,
    off = 0,
    many = 0;
  for (let k = 0; k < wide * wide; k += 1) {
    const was = between(from, wide, k % wide, Math.floor(k / wide));
    if (was[3] < cut * HIDDEN) continue;
    const now = between(back, wide, k % wide, Math.floor(k / wide));
    for (let c = 0; c < 3; c += 1) {
      square += (now[c] - was[c]) ** 2;
      off += now[c] - was[c];
    }
    many += 3;
  }
  return { db: 10 * Math.log10(HIDDEN ** 2 / Math.max(1e-9, square / many)), off: off / many };
};
