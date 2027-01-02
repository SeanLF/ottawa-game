import { ARMS } from "./replay-arms.ts";
import { CHASES } from "./replay-chases.ts";
import { HUNTS } from "./replay-hunts.ts";
import { ROUNDS } from "./replay-rounds.ts";
import type { Scene } from "./replay-script.ts";

export const SCENES: readonly Scene[] = [...HUNTS, ...CHASES, ...ARMS, ...ROUNDS];
