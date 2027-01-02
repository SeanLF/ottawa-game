import { present } from "../../life/wildlife/disabled-species.ts";
import rows from "./known-places.json" with { type: "json" };

export const known = present(rows, (r) => r.wild);
