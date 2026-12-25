import type { Light, Rgb } from "../light.ts";

export interface Zone { x: number; y: number; r: number }
interface Named { name: string; mx: number; my: number; r: number }
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** The light of a version, worn as far as it is night. By day a share `least` of it is left. */
export const dressed = (l: Light, worn: Partial<Omit<Light, "way">>, least: number): Light => {
  const t = mix(least, 1, l.night), out = { ...l } as unknown as Record<string, number | number[]>;
  for (const [n, v] of Object.entries(worn)) { const was = out[n]; out[n] = Array.isArray(v) ? (v as Rgb).map((q, k) => mix((was as number[])[k], q, t)) : mix(was as number, v, t); }
  return { ...(out as unknown as Light), night: l.night };
};
export const next = <T>(all: readonly T[], now: T): T => all[(all.indexOf(now) + 1) % all.length];
/** Memorials, places of worship and Indigenous works, and the ground round them: no neon and no advert there. */
export const zonesOf = (marks: readonly Named[], names: string): Zone[] => marks.filter((m) => new RegExp(names, "i").test(m.name)).map(({ mx: x, my: y, r }) => ({ x, y, r }));
export const mayGlow = (zones: readonly Zone[], metres: number, x: number, y: number): boolean => zones.every((z) => Math.hypot(z.x - x, z.y - y) - z.r > metres);
export const chance = (a: number, b: number): number => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
