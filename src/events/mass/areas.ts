import { gap, type Point, within } from "../../design/polygon.ts";
import plan from "./areas.json" with { type: "json" };

/** Ground that a great crowd fills: inside an outline, or so many metres on both sides of a street. */
export interface Area { id: string; outline?: number[][]; line?: number[][]; half?: number; many: number; faces: number[]; mingles: number; hours: number[][]; /** No cars and buses there on that day. */ shut?: boolean }
export const areas: readonly Area[] = plan.areas;
/** The day of the city, written by the festivals. In the 1890s it is none. */
export const today = { month: 0, day: 0 };
export const crowdDay = ({ month, day } = today): boolean => plan.days.some(([m, d]) => m === month && d === day);
/** Metres from the crowd; 0 inside it. */
export const offCrowd = ({ outline, line, half = 0 }: Area, x: number, y: number): number => {
  if (outline) return within([outline as Point[]], x, y) ? 0 : gap([outline as Point[]], x, y);
  const there = (line ?? []) as Point[];
  return Math.max(0, gap([[...there, ...there.slice(1, -1).reverse()]], x, y) - half);
};
export const inCrowd = (x: number, y: number, beyond = 0): boolean => crowdDay() && areas.some((a) => offCrowd(a, x, y) <= beyond);
/** Whether cars and buses stay out of here today. */
export const shutToday = (x: number, y: number): boolean => crowdDay() && areas.some((a) => a.shut === true && offCrowd(a, x, y) === 0);
