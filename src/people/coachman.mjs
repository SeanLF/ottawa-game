import { bake } from "./bakes.mjs";
import { ACTS, coachman } from "./driving.ts";

/** How a driver sits behind his horse: `node src/people/coachman.mjs <models/folk>`. */
bake("driver-1", ACTS, coachman, process.argv[2]);
