import { lesson } from "./held-pose-baker.ts";
import { ABOVE, BELOW, rider } from "./parents.ts";

const [folk, out = folk] = process.argv.slice(2);
lesson("parents-1", folk, out, BELOW, ABOVE, rider);
