import { shown } from "./events.ts";
import type { Form } from "./made.ts";
import { made } from "./made.ts";
import { stands } from "./ribwall.ts";
import type { Level } from "./rows.ts";

export type Maker = (level: Level) => Form;

export const builders: Record<string, Maker> = { ...made, ...shown, ...stands };
