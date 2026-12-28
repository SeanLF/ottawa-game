import { shown } from "./events.ts";
import { made } from "./made.ts";
import { stands } from "./ribwall.ts";

export const builders = { ...made, ...shown, ...stands };
