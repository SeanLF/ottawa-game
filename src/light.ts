import { getPosition } from "suncalc";
import moods from "./light.json";

export type Rgb = [number, number, number];
export interface Light { way: Rgb; sun: Rgb; power: number; top: Rgb; haze: Rgb; sky: Rgb; ground: Rgb; fill: number; mirror: number; night: number; exposure: number }
const DAY = 15, OFFSET = [5, 5, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5], PLACE = [45.4207, -75.6967] as const, MOON: Rgb = [-0.42, 0.72, 0.55];
const steps = moods as (Omit<Light, "way"> & { up: number })[];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const blend = <T extends number | Rgb>(a: T, b: T, t: number): T => (Array.isArray(a) ? a.map((v, k) => mix(v, (b as Rgb)[k], t)) : mix(a as number, b as number, t)) as T;
export const sunAt = (month: number, hour: number) => getPosition(new Date(Date.UTC(2026, month - 1, DAY) + (hour + OFFSET[month - 1]) * 3600e3), ...PLACE);
export const light = (month: number, hour: number, snow: number): Light => {
  const { azimuth, altitude } = sunAt(month, hour), k = Math.max(1, steps.findIndex((s) => s.up >= altitude)), b = altitude > steps[steps.length - 1].up ? steps[steps.length - 1] : steps[k], a = b === steps[k] ? steps[k - 1] : b, t = a === b ? 0 : Math.max(0, (altitude - a.up) / (b.up - a.up));
  const high = Math.max(altitude, 5) * Math.PI / 180, turn = azimuth * Math.PI / 180, way: Rgb = altitude < -5 ? MOON : [Math.sin(turn) * Math.cos(high), Math.sin(high), -Math.cos(turn) * Math.cos(high)], l = Math.hypot(...way), pale = 0.3 * snow;
  const out = Object.fromEntries((["sun", "power", "top", "haze", "sky", "ground", "fill", "mirror", "night", "exposure"] as const).map((n) => [n, blend(a[n], b[n], t)])) as unknown as Omit<Light, "way">, grey = (c: Rgb): Rgb => { const m = (c[0] + c[1] + c[2]) / 3; return blend(c, [m, m * 1.02, m * 1.06], pale); };
  return { ...out, way: way.map((v) => v / l) as Rgb, top: grey(out.top), haze: grey(out.haze), ground: blend(out.ground, out.sky, 0.6 * snow) };
};
