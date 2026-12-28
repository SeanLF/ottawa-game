import rules from "./swim.json" with { type: "json" };
import { shore } from "./shore.ts";

export const deep = (tall: number, near: number): number =>
  Math.max(0, tall - rules.head) * Math.min(1, Math.max(0, near / rules.rises));
export const fast = (size: number): number => rules.pace * size;
export const patience = rules.patience;
export const mayEnter = (wet: boolean, next: boolean, lift: number, leap: number): boolean =>
  wet || !next || lift >= leap;
export const mayLeave = (
  wet: (x: number, y: number) => boolean,
  dry: (x: number, y: number) => boolean,
  x: number,
  y: number,
  most?: number,
): [number, number] | null => shore(x, y, wet, dry, most);
