import { present } from "../../life/wild/away.ts";
import rows from "./known.json" with { type: "json" };

export const known = present(rows, (r) => r.wild);
