import { hashText } from "../../../base/core/hash-noise.ts";
import type { Sign } from "../../buildings/building-models/shop-signs.ts";
import type { Day } from "./calendar.ts";
import { draws } from "./crowd-levels.ts";
import { table, type Use } from "./schedule-schema.ts";

export interface Door {
  x: number;
  y: number;
  face: number;
  fame: number;
  use: Extract<Use, "night" | "food">;
}
const NIGHT = ["alcoholic", "bar", "pub", "lounge", "brewery", "nightlife", "dance_club", "music_venue"],
  FOOD = ["food_and_drink"],
  CALM = ["juice_bar", "non_alcoholic"],
  OUT = 1.6,
  ROW = 1.9,
  EACH = 2.4;
export const fameOf = (name: string): number => 0.04 + 0.96 * (hashText(name) / 4294967296) ** 3;
export const useOf = (sort: string): Door["use"] | null => {
  const last = sort.split("/").pop() ?? "";
  return NIGHT.some((w) => last.includes(w)) && !CALM.some((w) => last.includes(w))
    ? "night"
    : FOOD.some((w) => sort.startsWith(w))
      ? "food"
      : null;
};
export const doorsOf = (signs: Iterable<Sign>): Door[] =>
  [...signs].flatMap(([ax, ay, bx, by, , , name, sort]) => {
    const use = useOf(sort),
      long = Math.hypot(bx - ax, by - ay);
    if (!use || long < 1) return [];
    const ux = (bx - ax) / long,
      uy = (by - ay) / long,
      n = Math.max(1, Math.floor(long / EACH));
    return Array.from({ length: use === "night" ? n * 2 : n }, (_, k) => {
      const row = Math.floor(k / n),
        s = (((k % n) + (row ? 0.95 : 0.5)) / n) * long,
        out = OUT + row * ROW;
      return {
        x: ax + ux * s + uy * out,
        y: ay + uy * s - ux * out,
        face: Math.atan2(-ux, uy),
        fame: fameOf(name),
        use,
      };
    });
  });
export const lingers = (use: Door["use"], day: Day, hour: number, chill: number): number =>
  Math.min(1, draws(use, day, hour) / (use === "night" ? table.nights.pull : 1.1)) *
  (1 - 0.6 * Math.max(0, Math.min(1, chill)));
