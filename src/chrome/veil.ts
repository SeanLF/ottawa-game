import type { Climate } from "../calendar";
import type { Light, Rgb } from "../light";

const DULL = [0.5, 0.55, 0.61], HALF = 34 * Math.PI / 180, SKY = [0, 0.06, 0.16, 0.35, 0.65, 1];
const mix = (a: Rgb, b: Rgb, t: number) => a.map((v, k) => v + (b[k] - v) * t) as Rgb;
const css = (c: Rgb) => `color(srgb-linear ${c.map((v) => v.toFixed(4)).join(" ")})`;
export const horizon = (tilt: number) => Math.max(0, Math.min(100, 50 + 50 * Math.tan(tilt) / Math.tan(HALF)));
export const veil = ({ top: clear, haze, night }: Light, tilt: number, { snow, cloud }: Pick<Climate, "snow" | "cloud">) => {
  const line = horizon(tilt), shade = 0.16 + 0.3 * night + 0.46 * snow * (1 - night), top = mix(clear, DULL.map((v) => v * (1 - night)) as Rgb, cloud * 0.9), near = haze.map((v) => v * shade) as Rgb;
  const above = SKY.map((s) => { const y = line * (1 - s), up = Math.sin(Math.max(0, Math.atan((50 - y) / 50 * Math.tan(HALF)) + tilt)); return `${css(mix(haze, top, up ** 0.55))} ${y.toFixed(1)}%`; }).reverse();
  return { line, dark: haze[1] < 0.3, paint: `linear-gradient(${[...above, `${css(mix(haze, near, 0.55))} ${(line + 2).toFixed(1)}%`, `${css(near)} ${(line + (100 - line) * 0.35).toFixed(1)}%`].join(", ")})` };
};
