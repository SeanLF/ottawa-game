import { years } from "../character/current-character.ts";
import { rows } from "./move.ts";

export const KNOCKS = 3;

export const calm = matchMedia("(prefers-reduced-motion: reduce)");

const EYES = 1.7;

export const SAYS = 4200;

export const HUSH = 250,
  HIGH = 260,
  ROOM = 0.3,
  ABOVE = 1.2,
  HARSH = 8,
  AGAIN = 1.5,
  RECOIL = 0.25;

export const brow = (): number => EYES * years().size;
export const LOW = 2.5;

export const steady = (): boolean => calm.matches;

export const STEP_UP = 0.35;

export const GLIDE = { ...rows.walk, gain: 3, ease: 4 };
