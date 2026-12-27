// @ts-nocheck
import { bake } from "./bakes.ts";
import { ACTS, elder } from "./elder.ts";

bake("elder-1", ACTS, elder, ...process.argv.slice(2, 4));
