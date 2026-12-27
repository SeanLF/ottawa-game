// @ts-nocheck
import { lesson } from "./lesson.ts";
import { LOW, resting, WALKS } from "./unhoused.ts";

const [folk, out = folk] = process.argv.slice(2);
lesson("street-1", folk, out, WALKS, LOW, resting, "grown");
