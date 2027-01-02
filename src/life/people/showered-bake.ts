import { bake } from "./bakes.ts";
import { ACTS, showered } from "./showered.ts";

bake("showered-1", ACTS, showered, process.argv[2], process.argv[3]);
