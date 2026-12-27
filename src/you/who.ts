import { world } from "../core/world";
import { type Years, ages } from "./ages.ts";
import type { Feet } from "../player/move.ts";
import { isYoung } from "./young.ts";
import { keyOf, pure, type Recipe, tailor } from "./recipe.ts";

let seen: Recipe | null = null,
  key = "",
  coats = "",
  whole: string | null = null;
/** The choices are looked at only when they are others than in the picture before. */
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
/** What he has chosen to look like. */
export const chosen = (): Recipe => now();
export const chosenKey = (): string => {
  now();
  return key;
};
/** Whose coats, sleeves and colours of the season he has: somebody of the library. */
export const who = (): string => {
  now();
  return coats;
};
/** How large, quick and old he is. */
export const years = (): Years => ages[now().age];
let paced: { row: Feet; at: Years; made: Feet } | null = null;
/** His feet at his age. */
export const strides = (row: Feet): Feet => {
  const at = years();
  if (at.pace === 1 && at.hurry === 1) return row;
  if (paced?.row !== row || paced.at !== at)
    paced = { row, at, made: { ...row, cruise: row.cruise * at.pace, hurry: row.hurry * at.hurry } };
  return paced.made;
};
/** Clothes from a shop go on, so the costume comes off. */
export const undress = (): void => {
  const { who } = world.get();
  if (who.costume !== "none") world.set({ who: { ...who, costume: "none" } });
};
/** Whether the crowd has nobody who looks like him and is as large, so that he is always drawn by himself. */
export const mixture = (): boolean => {
  now();
  return whole === null || years().size !== 1;
};
/** Whether he is a toddler, who has powers. */
export const tiny = (): boolean => years().tiny === true;
/** Whether he is a child, whom nobody hurts. */
export const young = (): boolean => isYoung(now().age);
