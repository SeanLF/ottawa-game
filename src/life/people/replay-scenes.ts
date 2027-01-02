import { ORDERED } from "./replay-orders.ts";
import type { Scene } from "./replay-script.ts";
import { STREETS } from "./replay-streets-scenes.ts";
import { TROUBLES } from "./replay-troubles.ts";

export const SCENES: readonly Scene[] = [...STREETS, ...ORDERED, ...TROUBLES];
