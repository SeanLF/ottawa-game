import type { Light, Rgb } from "../light";

export const luma = (c: ArrayLike<number>) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
const PALE = 0.4;
/** Sky colours scaled so that open ground gets as much light from above as the page's own fill light gave it, and paler than the sky looks, as shade is in street photos. */
export const heavens = (l: Pick<Light, "top" | "haze" | "sky" | "fill" | "mirror">): { top: number[]; haze: number[]; mean: number } => {
  const mean = l.top.map((v, k) => l.haze[k] * 0.45 + v * 0.55), much = luma(l.sky) * l.fill / Math.PI + luma(mean) * l.mirror, gain = much / Math.max(luma(mean), 1e-4), soft = (c: Rgb) => { const g = luma(c); return c.map((v) => (g + (v - g) * PALE) * gain); };
  return { top: soft(l.top), haze: soft(l.haze), mean: much };
};
/** How far the eye opens in a dark street, against the same light on open ground. The spots are four bytes each: brightness over four, then whether the spot is out in the open. */
export const widen = (spots: ArrayLike<number>, open: number): number => {
  let sum = 0, n = 0;
  for (let k = 0; k < spots.length; k += 4) if (spots[k + 1] > 127) { sum += Math.log(Math.max(spots[k], 1) / 255 * 4); n += 1; }
  return n < 3 ? 1 : Math.max(0.85, Math.min(2.6, (open / Math.exp(sum / n)) ** 0.7));
};
