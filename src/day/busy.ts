import { about, type Day, move } from "./date.ts";
import { type Table, table, type Use, USES } from "./shape.ts";

export type Mix = readonly number[];
/** Homes and nothing else: what stands where the grid is silent. */
export const HOMES: Mix = USES.map((u) => (u === "home" ? 1 : 0));
export const curve = (row: readonly number[], hour: number): number => {
  const h = ((hour % 24) + 24) % 24,
    k = Math.floor(h);
  return (row[k] + (row[(k + 1) % 24] - row[k]) * (h - k)) / 100;
};
/** How much one use draws just now, 1 at its usual best hour. After midnight the bars still live by the evening before. */
export const draws = (use: Use, day: Day, hour: number, t: Table = table): number => {
  const night = t.nights.of === use,
    late = night && hour < t.nights.until,
    of = late ? about(move(day, -1)) : day,
    row = t.people[use][of.kind === "work" ? "work" : "rest"];
  let much = curve(row, hour) * (night ? t.nights.pull : 1);
  if (of.kind === "feast") much *= t.feast[use];
  if (night && (late || hour >= t.nights.from)) much *= of.kind === "feast" ? 1 : t.nights.week[of.weekday];
  if (use === "school" && !day.school) much *= t.idle.school ?? 1;
  if (use === "shop" && day.shut !== null && hour > day.shut) much *= 0.15;
  return much;
};
const usual = about({ year: 2026, month: 10, day: 14 });
const total = (mix: Mix, day: Day, hour: number): number =>
  USES.reduce((a, use, k) => a + (mix[k] ? mix[k] * draws(use, day, hour) : 0), 0);
const best = new Map<string, number>();
/** How busy the pavements of a place are, 0 to 1: 1 is the best hour of this very place on an ordinary Wednesday. */
export const crowd = (mix: Mix, day: Day, hour: number): number => {
  const key = mix.join();
  let most = best.get(key);
  if (most === undefined) {
    most = Math.max(...Array.from({ length: 24 }, (_, h) => total(mix, usual, h)), 1e-6);
    best.set(key, most);
  }
  return Math.max(table.floor, Math.min(1, total(mix, day, hour) / most));
};
/** Cars and bikes: most of them only pass through, the rest come for what stands there. */
export const wheels = (who: "cars" | "bikes", mix: Mix, day: Day, hour: number, workday: readonly number[]): number => {
  const pass = table.through[who],
    city = curve(day.kind === "work" ? workday : table.rest[who], hour);
  return Math.max(table.floor, Math.min(1, city * pass + (1 - pass) * Math.max(city * 0.85, crowd(mix, day, hour))));
};
