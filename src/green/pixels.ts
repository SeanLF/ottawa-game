import type { Pixels } from "../pixels";

export const masked = (rgba: Uint8ClampedArray, mask: Uint8ClampedArray) => { for (let q = 0; q < rgba.length; q += 4) rgba[q + 3] = mask[q]; };
export const bleed = (rgba: Uint8ClampedArray) => {
  const sum = [0, 0, 0];
  let many = 0;
  for (let q = 0; q < rgba.length; q += 4) if (rgba[q + 3] > 200) { for (let p = 0; p < 3; p += 1) sum[p] += rgba[q + p]; many += 1; }
  if (many) for (let q = 0; q < rgba.length; q += 4) if (rgba[q + 3] < 40) for (let p = 0; p < 3; p += 1) rgba[q + p] = sum[p] / many;
};
export interface Paving { pave: Pixels; drive: Pixels; kerb: number }
const HALF = 0.50196, NEAR = 3.984375, ROAD = -3.7, PER_METRE = 16;
export const offPaving = (lawn: Uint8Array, wide: number, { pave, drive, kerb }: Paving) => {
  const at = (p: Pixels, step: number, x: number, y: number) => p.data[(Math.floor(y * p.height) * p.width + Math.floor(x * p.width)) * step], high = lawn.length / wide;
  for (let k = 0; k < lawn.length; k += 1) {
    if (!lawn[k]) continue;
    const x = (k % wide + 0.5) / wide, y = (Math.floor(k / wide) + 0.5) / high, side = at(pave, 1, x, y);
    if (side && (at(drive, 4, x, y) / 255 - HALF) * kerb < ROAD) lawn[k] = Math.min(lawn[k], Math.max(0, Math.round((HALF - side / 255) * NEAR * PER_METRE)));
  }
};
