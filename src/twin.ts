import type { Material } from "three";

/** The same material under a second name. three.js keeps one program per material, so one that draws single pieces and a batch or a crowd in the same frame is looked up again at every change, with all its settings as text.
 * It stands on the first one instead of being a copy, so a later change to that one, also of its shader, counts for both. */
export const twin = <M extends Material>(material: M): M => Object.create(material) as M;
