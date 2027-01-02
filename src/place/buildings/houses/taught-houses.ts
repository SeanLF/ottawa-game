import { PUBLIC } from "../../../base/core/public-paths.ts";
import seen from "./rows.json" with { type: "json" };
import street from "./street.json" with { type: "json" };

export const told: unknown[] = PUBLIC ? seen : [...seen, ...street];
