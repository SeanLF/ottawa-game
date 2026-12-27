import type { Light, Rgb } from "../sky/light";

export const luma = (c: ArrayLike<number>) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
const PALE = 0.2,
  LIFT = { day: 1.8, night: 1.3 },
  OPENS = 0.85,
  WIDEST = 3,
  TIGHTEST = 0.6,
  BRIGHT = { grey: 1.4, sunny: 1.15 },
  SUNNY = 0.4;
export const heavens = (
  l: Pick<Light, "top" | "haze" | "sky" | "fill" | "mirror" | "night">,
): { top: number[]; haze: number[]; mean: number; flat: number } => {
  const mean = l.top.map((v, k) => l.haze[k] * 0.45 + v * 0.55),
    flat = (luma(l.sky) * l.fill) / Math.PI + luma(mean) * l.mirror,
    much = flat * (LIFT.day + (LIFT.night - LIFT.day) * l.night),
    gain = much / Math.max(luma(mean), 1e-4),
    soft = (c: Rgb) => {
      const g = luma(c);
      return c.map((v) => (g + (v - g) * PALE) * gain);
    };
  return { top: soft(l.top), haze: soft(l.haze), mean: much, flat };
};
export const widen = (spots: ArrayLike<number>, open: number, sun: number): number => {
  let sum = 0,
    n = 0;
  for (let k = 0; k < spots.length; k += 4)
    if (spots[k + 1] > 127) {
      sum += Math.log((Math.max(spots[k], 1) / 255) * 4);
      n += 1;
    }
  return n < 3
    ? 1
    : Math.max(
        TIGHTEST,
        Math.min(
          WIDEST,
          (BRIGHT.grey + (BRIGHT.sunny - BRIGHT.grey) * Math.min(1, sun / SUNNY)) * (open / Math.exp(sum / n)) ** OPENS,
        ),
      );
};
