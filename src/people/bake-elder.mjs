import { bake } from "./bakes.mjs";
import { ACTS, elder } from "./elder.ts";

bake("elder-1", ACTS, elder, ...process.argv.slice(2, 4));
