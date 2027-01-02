import { bake } from "./bakes.ts";
import { ACTS, elder } from "./elder.ts";

bake("elder-1", ACTS, elder, process.argv[2], process.argv[3]);
