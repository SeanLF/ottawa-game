import { lesson } from "./lesson.mjs";
import { ASKS } from "./press.ts";

const [folk, out = folk] = process.argv.slice(2);
lesson("press-1", folk, out, ASKS);
