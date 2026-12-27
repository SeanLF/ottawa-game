// @ts-nocheck
import { lesson } from "./lesson.ts";
import { MADE, nightly, WALKS } from "./nightly.ts";

const [folk, out = folk] = process.argv.slice(2);
lesson("night-1", folk, out, WALKS, MADE, nightly, "grown");
