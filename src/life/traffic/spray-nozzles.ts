import { flight } from "./snow-blower.ts";
import raw from "./snow-spray.json" with { type: "json" };

type Kind = keyof typeof raw.kinds;
export interface Throw {
  kind: Kind;
  at: number[];
  end?: number[];
  to: number[];
  perMetre: number;
  chute?: number;
}
export const FALL = 9.8;
const STILL = 0.3;
export const kinds = raw.kinds;
const table = raw.jets as unknown as Record<string, Throw[]>;
export const jetsOf = (model: string): Throw[] => table[model] ?? [];
export const turns = (model: string): boolean => jetsOf(model).some((j) => j.chute !== undefined);
export const smokes = (model: string): boolean => jetsOf(model).some((j) => j.kind === "exhaust");
export const lifeOf = ({ kind, at, to }: Throw): number =>
  kinds[kind].life || flight(at[1], to[1], FALL) + kinds[kind].rest;
export const reachOf = (jet: Throw): number => Math.hypot(jet.to[0], jet.to[2]) * flight(jet.at[1], jet.to[1], FALL);
export const shareOf = (jet: Throw, speed: number, grains: number): number =>
  speed < STILL ? 0 : Math.min(1, (jet.perMetre * speed * lifeOf(jet)) / grains);
