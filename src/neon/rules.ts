import type { Light, Rgb } from "../sky/light.ts";

export interface Zone {
  x: number;
  y: number;
  r: number;
}
interface Named {
  name: string;
  mx: number;
  my: number;
  r: number;
}
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** The light of a version, worn as far as it is night. By day a share `least` of it is left. */
export const dressed = (l: Light, worn: Partial<Omit<Light, "way">>, least: number): Light => {
  const t = mix(least, 1, l.night),
    out = { ...l } as unknown as Record<string, number | number[]>;
  for (const [n, v] of Object.entries(worn)) {
    const was = out[n];
    out[n] = Array.isArray(v) ? (v as Rgb).map((q, k) => mix((was as number[])[k], q, t)) : mix(was as number, v, t);
  }
  return { ...(out as unknown as Light), night: l.night };
};
export type Factors = Partial<Record<Exclude<keyof Light, "way" | "night" | "exposure">, number | readonly number[]>>;
/** The light with the factors of a version on it: those of the day and those of the night, mixed by how dark it is. */
export const tinted = (l: Light, day: Factors, night: Factors): Light => {
  const out = { ...l } as unknown as Record<string, number | number[]>,
    by = (f: Factors, n: string, k: number): number => {
      const v = (f as Record<string, number | readonly number[] | undefined>)[n];
      return typeof v === "object" ? v[k] : (v ?? 1);
    };
  for (const n of new Set([...Object.keys(day), ...Object.keys(night)])) {
    const was = out[n],
      f = (k: number): number => mix(by(day, n, k), by(night, n, k), l.night);
    out[n] = Array.isArray(was) ? was.map((v, k) => v * f(k)) : was * f(0);
  }
  return out as unknown as Light;
};
export const next = <T>(all: readonly T[], now: T): T => all[(all.indexOf(now) + 1) % all.length];
/** Memorials, places of worship and Indigenous works, and the ground round them: no neon and no advert there. */
export const zonesOf = (marks: readonly Named[], names: string): Zone[] =>
  marks.filter((m) => new RegExp(names, "i").test(m.name)).map(({ mx: x, my: y, r }) => ({ x, y, r }));
export const mayGlow = (zones: readonly Zone[], metres: number, x: number, y: number): boolean =>
  zones.every((z) => Math.hypot(z.x - x, z.y - y) - z.r > metres);
/** Wipes the quiet places, with their ground, out of the picture of the lights: four bytes for each texel, which starts at x0, y0. A texel that is all nought is quiet, so the ground draws no lit kerb there. */
export const hush = (
  picture: Uint8Array,
  wide: number,
  texel: number,
  x0: number,
  y0: number,
  zones: readonly Zone[],
  metres: number,
): void => {
  for (const { x, y, r } of zones) {
    const far = r + metres + texel,
      from = (v: number, o: number) => Math.max(0, Math.floor((v - far - o) / texel)),
      to = (v: number, o: number) => Math.min(wide - 1, Math.ceil((v + far - o) / texel));
    for (let j = from(y, y0); j <= to(y, y0); j += 1)
      for (let i = from(x, x0); i <= to(x, x0); i += 1)
        if (Math.hypot(x0 + (i + 0.5) * texel - x, y0 + (j + 0.5) * texel - y) < far)
          picture.fill(0, (j * wide + i) * 4, (j * wide + i) * 4 + 4);
  }
};
/** Which walls look at a busy street: the street lies before them, not beside or behind them. The lines are cut down to those near x, y first, so that asking is cheap. */
export const facing = (
  lines: readonly (readonly number[])[],
  x: number,
  y: number,
  reach: number,
  metres: number,
): ((mx: number, my: number, nx: number, ny: number) => boolean) => {
  const near: number[] = [];
  for (const l of lines)
    for (let k = 2; k < l.length; k += 2)
      if (
        Math.max(l[k - 2], l[k]) > x - reach &&
        Math.min(l[k - 2], l[k]) < x + reach &&
        Math.max(l[k - 1], l[k + 1]) > y - reach &&
        Math.min(l[k - 1], l[k + 1]) < y + reach
      )
        near.push(l[k - 2], l[k - 1], l[k], l[k + 1]);
  const off = (a: number, b: number): number => {
    let best = Infinity;
    for (let k = 0; k < near.length; k += 4) {
      const dx = near[k + 2] - near[k],
        dy = near[k + 3] - near[k + 1],
        t = Math.max(0, Math.min(1, ((a - near[k]) * dx + (b - near[k + 1]) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(a - near[k] - dx * t, b - near[k + 1] - dy * t));
    }
    return best;
  };
  return (mx, my, nx, ny) => {
    const before = off(mx + nx * 9, my + ny * 9);
    return before < metres && off(mx, my) - before > 4;
  };
};
export const chance = (a: number, b: number): number => {
  const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return v - Math.floor(v);
};
