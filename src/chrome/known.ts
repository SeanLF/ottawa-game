import { present } from "../wild/away.ts";
import rows from "./known.json" with { type: "json" };

/** The places people ask for. A row with `wild` leads to an animal, and is there only as long as that animal is. */
export const known = present(rows, (r) => r.wild);
