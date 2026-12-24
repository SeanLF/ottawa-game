import type { Light, Rgb } from "../light";

export const luma = (c: ArrayLike<number>) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
const PALE = 0.4, LIFT = 1.3, OPENS = 0.85, WIDEST = 3;
export const heavens = (l: Pick<Light, "top" | "haze" | "sky" | "fill" | "mirror">): { top: number[]; haze: number[]; mean: number } => {
  const mean = l.top.map((v, k) => l.haze[k] * 0.45 + v * 0.55), much = LIFT * (luma(l.sky) * l.fill / Math.PI + luma(mean) * l.mirror), gain = much / Math.max(luma(mean), 1e-4), soft = (c: Rgb) => { const g = luma(c); return c.map((v) => (g + (v - g) * PALE) * gain); };
  return { top: soft(l.top), haze: soft(l.haze), mean: much };
};
export const widen = (spots: ArrayLike<number>, open: number): number => {
  let sum = 0, n = 0;
  for (let k = 0; k < spots.length; k += 4) if (spots[k + 1] > 127) { sum += Math.log(Math.max(spots[k], 1) / 255 * 4); n += 1; }
  return n < 3 ? 1 : Math.max(0.85, Math.min(WIDEST, (open / Math.exp(sum / n)) ** OPENS));
};
