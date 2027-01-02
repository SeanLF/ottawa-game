import { PUBLIC } from "../../../base/core/ways.ts";
import seen from "./rows.json" with { type: "json" };
import street from "./street.json" with { type: "json" };

export const told: unknown[] = PUBLIC ? seen : [...seen, ...street];
