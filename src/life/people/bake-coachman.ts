import { bake } from "./bakes.ts";
import { ACTS, coachman } from "./coachman-animations.ts";

bake("driver-1", ACTS, coachman, process.argv[2]);
