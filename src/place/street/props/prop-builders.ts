import { shown } from "./event-prop-shapes.ts";
import type { Form } from "./handmade-props.ts";
import { made } from "./handmade-props.ts";
import type { Level } from "./prop-rows.ts";
import { stands } from "./rib-stall.ts";

export type Maker = (level: Level) => Form;

export const builders: Record<string, Maker> = { ...made, ...shown, ...stands };
