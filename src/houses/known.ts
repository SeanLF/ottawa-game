import { PUBLIC } from "../core/ways.ts";
import seen from "./rows.json" with { type: "json" };
import street from "./street.json" with { type: "json" };

/** Houses read off photos, one row each. Those of street.json were read off photos by Mapillary contributors, and the public page goes without them. */
export const told: unknown[] = PUBLIC ? seen : [...seen, ...street];
