import { writeFileSync } from "node:fs";
import { lensSettings } from "../../src/contracts/vehicles.ts";
import { fits, PRESENT } from "./lens-fit.ts";

if (!PRESENT) throw new Error("needs the city data");
const rows = lensSettings.models,
  bodies = await fits();
writeFileSync(new URL("../../src/traffic/lens-depths.json", import.meta.url), `${JSON.stringify({ rows, bodies })}\n`);
console.log(`${Object.keys(bodies).length} bodies`);
