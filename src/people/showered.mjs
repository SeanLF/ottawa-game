import { bake } from "./bakes.mjs";
import { ACTS, showered } from "./showered.ts";

bake("showered-1", ACTS, showered, ...process.argv.slice(2, 4));
