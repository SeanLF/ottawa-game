import type { Family } from "../contracts/controls.ts";
import type { Control } from "../contracts/controls.ts";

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
export const native = <K extends string>(family: Family, k: K): K =>
  (family !== "nintendo" ? k : k === YES ? BACK : k === BACK ? YES : k) as K;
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
