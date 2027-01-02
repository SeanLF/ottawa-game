import type { Jet } from "./water-spray.ts";

export interface Machine {
  id: string;
  paints: boolean;
  long: number;
  wide: number;
  tall: number;
  front: number;
  rear: number;
  lamps?: [side: number, up: number, ahead: number][];
  belts?: number;
  jets?: Jet[];
}
export const due = (rule: { snow: number; gangs: number }, snow: number, today: boolean): number =>
  today && snow > rule.snow ? rule.gangs : 0;
export const berth = (lanes: number, fromKerb: number): number => Math.max(0, lanes - 1 - fromKerb);
export const hold = (ahead: number, stagger: number, apart: number): number =>
  Math.max(0, Math.min(1.25, (ahead - apart) / (stagger - apart)));
