import { bake } from "../../life/people/bakes.ts";
import { ACTS, diver } from "./dives.ts";

bake("tackle-1", ACTS, diver, process.argv[2], process.argv[3]);
