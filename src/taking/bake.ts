import { bake } from "../people/bakes.ts";
import { ACTS, officer } from "./poses.ts";

bake("officer-1", ACTS, officer, process.argv[2], process.argv[3]);
