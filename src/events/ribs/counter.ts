import type { Sign } from "../../signs.ts";
import table from "./crews.json" with { type: "json" };

export const KIND = "ribs_";
/** Which crew a piece of a festival belongs to, or -1. */
export const crewOf = (model: string): number => (model.startsWith(KIND) ? table.crews.findIndex((c) => c.id === model.slice(KIND.length)) : -1);
const HALF = 5.6, AHEAD = 2.1, HIGH = 1, SORT = "food_and_drink/restaurant/barbecue_restaurant";
/** The counter of a rib stand as a shop front, so that whoever stands before it is offered the menu. */
export const counterOf = (crew: number, x: number, y: number, turn: number): Sign => {
  const c = Math.cos(turn), s = Math.sin(turn), at = (along: number): [number, number] => [x + c * AHEAD - s * along, y + s * AHEAD + c * along];
  return [...at(-HALF), ...at(HALF), 0, HIGH, table.crews[crew].name, SORT];
};
/** The counters that sell just now. The events write them, the shops read them. */
export const counters: { signs: Sign[]; silent: Sign[] } = { signs: [], silent: [] };
