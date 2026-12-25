import type { Sign } from "../signs";
import { draws } from "./busy.ts";
import type { Day } from "./date.ts";
import { table, type Use } from "./shape.ts";

/** A place on the pavement before a bar or a restaurant where a few people can stand. `face` looks away from the wall, `fame` is how well liked the house is, 0 to 1. */
export interface Door { x: number; y: number; face: number; fame: number; use: Extract<Use, "night" | "food"> }
const NIGHT = ["alcoholic", "bar", "pub", "lounge", "brewery", "nightlife", "dance_club", "music_venue"], FOOD = ["food_and_drink"], CALM = ["juice_bar", "non_alcoholic"], OUT = 1.6, ROW = 1.9, EACH = 2.4, CLEAR = 1.25;
/** The door is in the middle of a front: a place there moves beside it, so that people can go in and out. */
export const besides = (s: number, long: number): number => { const off = s - long / 2; return Math.abs(off) >= CLEAR ? s : long / 2 + (off < 0 ? -1 : 1) * Math.min(CLEAR, long / 2); };
/** The same name is always liked as much: a few houses draw a crowd and most draw a handful, because one group at every door looks like nobody at all. */
export const fameOf = (name: string): number => { let h = 2166136261; for (let k = 0; k < name.length; k += 1) h = Math.imul(h ^ name.charCodeAt(k), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return 0.04 + 0.96 * (((h ^ (h >>> 13)) >>> 0) / 4294967296) ** 3; };
export const useOf = (sort: string): Door["use"] | null => { const last = sort.split("/").pop() ?? ""; return NIGHT.some((w) => last.includes(w)) && !CALM.some((w) => last.includes(w)) ? "night" : FOOD.some((w) => sort.startsWith(w)) ? "food" : null; };
/** One place for every two and a half metres of front, so that a wide bar has several groups and a small one has one; before bars there is a second row. */
export const doorsOf = (signs: Iterable<Sign>): Door[] => [...signs].flatMap(([ax, ay, bx, by, , , name, sort]) => {
  const use = useOf(sort), long = Math.hypot(bx - ax, by - ay);
  if (!use || long < 1) return [];
  const ux = (bx - ax) / long, uy = (by - ay) / long, n = Math.max(1, Math.floor(long / EACH));
  return Array.from({ length: use === "night" ? n * 2 : n }, (_, k) => { const row = Math.floor(k / n), s = besides((((k % n) + (row ? 0.95 : 0.5)) / n) * long, long), out = OUT + row * ROW; return { x: ax + ux * s + uy * out, y: ay + uy * s - ux * out, face: Math.atan2(-ux, uy), fame: fameOf(name), use }; });
});
/** How many of the people who come now stay before a door, 0 to 1: many at night before bars, some at meals, few in the cold. */
export const lingers = (use: Door["use"], day: Day, hour: number, chill: number): number => Math.min(1, draws(use, day, hour) / (use === "night" ? table.nights.pull : 1.1)) * (1 - 0.6 * Math.max(0, Math.min(1, chill)));
