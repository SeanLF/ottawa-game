import type { LeafName } from "../../../base/contracts/leaf-looks.ts";
import { hash } from "../../../base/core/hash-noise.ts";
import rows from "./tree-forms.json" with { type: "json" };
import type { Kind } from "./tree-kinds.ts";

export type Form = keyof typeof rows.forms;
export type Detail = keyof typeof rows.levels;
export const forms = Object.keys(rows.forms) as Form[];
export const details = Object.keys(rows.levels) as Detail[];
const formOf = (kind: Kind): Form => rows.kinds[kind] as Form;
export const slotOf = (kind: Kind, x: number, y: number): number =>
  forms.indexOf(formOf(kind)) + forms.length * Math.floor(hash(x * 2.7, y * 1.9) * rows.variants.length);
export const table = rows;
export const lookOf = (form: Form): "grown" | LeafName => rows.forms[form].look as "grown" | LeafName;
