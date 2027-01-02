import type { Blow, Part } from "./gun-state.ts";
import type { Act } from "./zombie-animations.ts";

const LIMB = 0.5;
export const weightOf = (part: Part, head: number, push: number, leg: boolean): number =>
  part === "head" ? Math.max(head, push) : leg ? push * LIMB : push;
export const jerkOf = (leg: boolean, side: Blow["side"]): Act =>
  leg ? "trips" : side === "left" ? "jerks-left" : side === "right" ? "jerks-right" : "jerks-back";
