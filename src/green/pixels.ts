export const masked = (rgba: Uint8ClampedArray, mask: Uint8ClampedArray) => {
  for (let q = 0; q < rgba.length; q += 4) rgba[q + 3] = mask[q];
};
export const bleed = (rgba: Uint8ClampedArray) => {
  const sum = [0, 0, 0];
  let many = 0;
  for (let q = 0; q < rgba.length; q += 4)
    if (rgba[q + 3] > 200) {
      for (let p = 0; p < 3; p += 1) sum[p] += rgba[q + p];
      many += 1;
    }
  if (many)
    for (let q = 0; q < rgba.length; q += 4)
      if (rgba[q + 3] < 40) for (let p = 0; p < 3; p += 1) rgba[q + p] = sum[p] / many;
};
