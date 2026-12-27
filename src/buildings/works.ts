import years from "./years.json" with { type: "json" };

export interface Work {
  name: string;
  by?: string | undefined;
  x: number;
  y: number;
  r: number;
  stands?: () => boolean;
}
const CORE = 0.6,
  SEEN = 110,
  CLOSE = 15,
  PER_SIZE = 7,
  BEHIND = 2.2,
  YEARS: Partial<Record<string, { year: number }>> = years.years,
  SAYS: Partial<Record<string, string>> = years.says;
const nameOf = (name: string): string => SAYS[name] ?? name;
export const creditAt = (works: readonly Work[], x: number, y: number, look = Number.NaN, but = ""): string => {
  let best: Work | null = null,
    far = SEEN;
  for (const w of works) {
    const dx = w.x - x,
      dy = w.y - y,
      flat = Math.hypot(dx, dy),
      out = Math.max(0, flat - w.r * CORE),
      ahead = Number.isNaN(look) || flat < w.r ? 1 : (dx * Math.cos(look) + dy * Math.sin(look)) / flat,
      d = out * (BEHIND - (BEHIND - 1) * Math.max(0, ahead));
    if (d < far && out < CLOSE + w.r * PER_SIZE && nameOf(w.name) && nameOf(w.name) !== but && w.stands?.() !== false) {
      far = d;
      best = w;
    }
  }
  return best && !but.endsWith(`, ${nameOf(best.name)}`)
    ? [nameOf(best.name), best.by, YEARS[best.name]?.year].filter(Boolean).join(", ")
    : "";
};
export const works: Work[] = [];
