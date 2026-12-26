import { world } from "../world";
import { keyOf, pure, type Recipe, tailor } from "./recipe.ts";

let seen: Recipe | null = null, key = "", coats = "", whole: string | null = null;
/** The choices are looked at only when they are others than in the picture before. */
const now = (): Recipe => { const { who } = world.get(); if (who !== seen) { seen = who; key = keyOf(who); coats = tailor(who); whole = pure(who); } return who; };
/** What he has chosen to look like. */
export const chosen = (): Recipe => now();
export const chosenKey = (): string => { now(); return key; };
/** Whose coats, sleeves and colours of the season he has: somebody of the library. */
export const who = (): string => { now(); return coats; };
/** Clothes from a shop go on, so the costume comes off. */
export const undress = (): void => { const { who } = world.get(); if (who.costume !== "none") world.set({ who: { ...who, costume: "none" } }); };
/** Whether the crowd has nobody who looks like him, so that he is always drawn by himself. */
export const mixture = (): boolean => { now(); return whole === null; };
