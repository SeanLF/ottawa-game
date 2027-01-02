import { present } from "../../life/wildlife/away.ts";
import rows from "./known.json" with { type: "json" };

export const known = present(rows, (r) => r.wild);
