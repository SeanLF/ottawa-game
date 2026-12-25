import type { Sign } from "../signs";
import { draws } from "./busy.ts";
import type { Day } from "./date.ts";
import { table, type Use } from "./shape.ts";

/** A place on the pavement before a bar or a restaurant where a few people can stand. `face` looks away from the wall. */
export interface Door { x: number; y: number; face: number; use: Extract<Use, "night" | "food"> }
const NIGHT = ["alcoholic", "bar", "pub", "lounge", "brewery", "nightlife", "dance_club", "music_venue"], FOOD = ["food_and_drink"], CALM = ["juice_bar", "non_alcoholic"], OUT = 1.7, EACH = 3.2;
export const useOf = (sort: string): Door["use"] | null => { const last = sort.split("/").pop() ?? ""; return NIGHT.some((w) => last.includes(w)) && !CALM.some((w) => last.includes(w)) ? "night" : FOOD.some((w) => sort.startsWith(w)) ? "food" : null; };
/** One place for every three metres of front, so that a wide bar has several groups and a small one has one. */
export const doorsOf = (signs: Iterable<Sign>): Door[] => [...signs].flatMap(([ax, ay, bx, by, , , , sort]) => {
  const use = useOf(sort), long = Math.hypot(bx - ax, by - ay);
  if (!use || long < 1) return [];
  const ux = (bx - ax) / long, uy = (by - ay) / long, n = Math.max(1, Math.floor(long / EACH));
  return Array.from({ length: n }, (_, k) => { const s = ((k + 0.5) / n) * long; return { x: ax + ux * s + uy * OUT, y: ay + uy * s - ux * OUT, face: Math.atan2(-ux, uy), use }; });
});
/** How many of the people who come now stay before a door, 0 to 1: many at night before bars, some at meals, few in the cold. */
export const lingers = (use: Door["use"], day: Day, hour: number, chill: number): number => Math.min(1, draws(use, day, hour) / (use === "night" ? table.nights.pull : 1.1)) * (1 - 0.6 * Math.max(0, Math.min(1, chill)));
