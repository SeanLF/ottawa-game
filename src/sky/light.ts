import { getPosition } from "suncalc";
import moods from "./light.json";

export type Rgb = [number, number, number];
export interface Light {
  way: Rgb;
  sun: Rgb;
  power: number;
  top: Rgb;
  haze: Rgb;
  sky: Rgb;
  ground: Rgb;
  fill: number;
  mirror: number;
  night: number;
  exposure: number;
}
const DAY = 15,
  OFFSET = [5, 5, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5],
  PLACE = [45.4207, -75.6967] as const,
  MOON: Rgb = [-0.42, 0.72, 0.55];
const steps = moods as (Omit<Light, "way"> & { up: number })[];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = <T extends number | Rgb>(a: T, b: T, t: number): T =>
  (Array.isArray(a) ? a.map((v, k) => mix(v, (b as Rgb)[k], t)) : mix(a as number, b as number, t)) as T;
export const veil = (l: Light, milky: number, cloud: number): Light => {
  const k = cloud * 0.92,
    grey = (c: Rgb): Rgb => {
      const m = c[0] * 0.3 + c[1] * 0.45 + c[2] * 0.25;
      return blend(c, [m * 0.94, m * 0.97, m], k);
    };
  return {
    ...l,
    top: grey(l.top),
    haze: grey(l.haze),
    sky: grey(l.sky),
    power: l.power * (1 - 0.35 * milky) * (1 - 0.88 * cloud),
    fill: l.fill * (1 + 0.12 * milky + 0.55 * cloud),
  };
};
const NEARLY = 0.68,
  FOLDS = 0.08,
  SINKS = 0.04;
/** The sky at the top of the picture, as CSS and as the screen shows it (three's neutral tone curve under its bend). Safari paints the strip behind the clock of a phone in the colour of the page. */
export const strip = (l: Light): string => {
  const c = blend(l.haze, l.top, NEARLY).map((v) => v * l.exposure),
    low = Math.min(...c),
    off = low < FOLDS ? low - 6.25 * low * low : SINKS;
  return `#${c
    .map((v) => {
      const x = Math.min(1, Math.max(0, v - off));
      return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055))
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;
};
export const sunAt = (month: number, hour: number) =>
  getPosition(new Date(Date.UTC(2026, month - 1, DAY) + (hour + OFFSET[month - 1]) * 3600e3), ...PLACE);
export const light = (month: number, hour: number, snow: number): Light => {
  const { azimuth, altitude } = sunAt(month, hour),
    k = Math.max(
      1,
      steps.findIndex((s) => s.up >= altitude),
    ),
    b = altitude > steps[steps.length - 1].up ? steps[steps.length - 1] : steps[k],
    a = b === steps[k] ? steps[k - 1] : b,
    t = a === b ? 0 : Math.max(0, (altitude - a.up) / (b.up - a.up));
  const high = (Math.max(altitude, 5) * Math.PI) / 180,
    turn = (azimuth * Math.PI) / 180,
    way: Rgb =
      altitude < -5 ? MOON : [Math.sin(turn) * Math.cos(high), Math.sin(high), -Math.cos(turn) * Math.cos(high)],
    l = Math.hypot(...way),
    pale = 0.3 * snow;
  const out = Object.fromEntries(
      (["sun", "power", "top", "haze", "sky", "ground", "fill", "mirror", "night", "exposure"] as const).map((n) => [
        n,
        blend(a[n], b[n], t),
      ]),
    ) as unknown as Omit<Light, "way">,
    grey = (c: Rgb): Rgb => {
      const m = (c[0] + c[1] + c[2]) / 3;
      return blend(c, [m, m * 1.02, m * 1.06], pale);
    };
  return {
    ...out,
    way: way.map((v) => v / l) as Rgb,
    top: grey(out.top),
    haze: grey(out.haze),
    ground: blend(out.ground, out.sky, 0.6 * snow),
  };
};
