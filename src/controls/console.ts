import type { Family } from "./family.ts";
import type { Control } from "./resolve.ts";

/** Where one chooses and goes back. On a Nintendo controller A, at the right, says yes and B, at the bottom, goes back; Xbox and PlayStation say yes at the bottom. */
const MENUS: ReadonlySet<string> = new Set([
  "sheet",
  "menu",
  "who",
  "map",
  "find",
  "tell",
  "pin",
  "world",
  "verdict",
  "died",
  "over",
  "sizing",
  "wheel",
  "thumb",
]);
const YES = "Gamepad_FaceButton_Bottom",
  BACK = "Gamepad_FaceButton_Right";
const inMenus = (layers: readonly string[]): boolean => layers.some((l) => MENUS.has(l));
/** The button for the same answer on the controller of this maker. */
export const native = <K extends string>(family: Family, k: K): K =>
  (family !== "nintendo" ? k : k === YES ? BACK : k === BACK ? YES : k) as K;
/** The controls as this maker's players expect them. Keys that somebody chose himself stay where he put them. */
export const fitted = (
  controls: readonly Control[],
  family: Family,
  layers: readonly string[],
  own: object = {},
): Control[] =>
  controls.map((c) =>
    family === "nintendo" && inMenus(layers) && !Object.hasOwn(own, c.action)
      ? { ...c, gamepad: c.gamepad.map((k) => native(family, k)) }
      : c,
  );
