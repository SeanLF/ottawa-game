import type { Put } from "./furnish.ts";

const SLENDER = 1.35,
  LONG = 1.95;
/** The circles that keep people out of a thing: several for a long one. */
export const ground = (p: Put): Put[] => {
  if (p.hangs) return [];
  const long = Math.max(p.w, p.d),
    deep = Math.min(p.w, p.d) / 2;
  if (p.size || (long < LONG && long < deep * 2 * SLENDER)) return [p];
  const n = Math.ceil(long / 0.9),
    c = Math.cos(p.turn),
    q = Math.sin(p.turn),
    wide = p.w >= p.d;
  return Array.from({ length: n }, (_, k) => {
    const u = ((k + 0.5) / n - 0.5) * Math.max(0, long - deep);
    return { ...p, x: p.x + (wide ? -q : c) * u, y: p.y + (wide ? c : q) * u, r: Math.max(0.3, deep * 0.95) };
  });
};
