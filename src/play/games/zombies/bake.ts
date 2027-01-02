import { bake } from "../../../life/people/bakes.ts";
import { ACTS, undead } from "./poses.ts";

bake("undead-4", ACTS, undead, process.argv[2], process.argv[3]);
