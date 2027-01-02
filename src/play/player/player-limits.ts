import { years } from "../character/current-character.ts";

export const KNOCKS = 3;

export const calm = matchMedia("(prefers-reduced-motion: reduce)");

const EYES = 1.7;

export const SAYS = 4200;

export const brow = (): number => EYES * years().size;
