import { world } from "../../base/core/world-settings.ts";
import type { Feet } from "../player/move.ts";
import { isYoung } from "./age-limits.ts";
import { ages, type Years } from "./ages.ts";
import { keyOf, pure, type Recipe, tailor } from "./appearance-recipe.ts";

let seen: Recipe | null = null,
  key = "",
  coats = "",
  whole: string | null = null;
const now = (): Recipe => {
  const { who } = world.get();
  if (who !== seen) {
    seen = who;
    key = keyOf(who);
    coats = tailor(who);
    whole = pure(who);
  }
  return who;
};
export const chosen = (): Recipe => now();
export const chosenKey = (): string => {
  now();
  return key;
};
export const who = (): string => {
  now();
  return coats;
};
export const years = (): Years => ages[now().age];
let paced: { row: Feet; at: Years; made: Feet } | null = null;
export const strides = (row: Feet): Feet => {
  const at = years();
  if (at.pace === 1 && at.hurry === 1) return row;
  if (paced?.row !== row || paced.at !== at)
    paced = { row, at, made: { ...row, cruise: row.cruise * at.pace, hurry: row.hurry * at.hurry } };
  return paced.made;
};
export const undress = (): void => {
  const { who } = world.get();
  if (who.costume !== "none") world.set({ who: { ...who, costume: "none" } });
};
export const mixture = (): boolean => {
  now();
  return whole === null || years().size !== 1;
};
export const tiny = (): boolean => years().tiny === true;
export const young = (): boolean => isYoung(now().age);
