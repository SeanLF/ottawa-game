import type { Sign } from "../../buildings/signs.ts";
import stalls from "../stalls.json" with { type: "json" };
import table from "./crews.json" with { type: "json" };

const KIND = "ribs_";
/** Which crew a piece of a festival belongs to, or -1. */
export const crewOf = (model: string): number =>
  model.startsWith(KIND) ? table.crews.findIndex((c) => c.id === model.slice(KIND.length)) : -1;
const HALF = 5.6,
  AHEAD = 2.1,
  HIGH = 1,
  SORT = "food_and_drink/restaurant/barbecue_restaurant";
/** The counter of a stand that sells food as a shop front, so that whoever stands before it is offered the menu; null for a piece that sells nothing. */
export const counterOf = (model: string, x: number, y: number, turn: number): Sign | null => {
  const crew = table.crews[crewOf(model)],
    own = crew
      ? { name: crew.name, half: HALF, ahead: AHEAD }
      : (stalls as Record<string, { name: string; half: number; ahead: number }>)[model];
  if (!own) return null;
  const c = Math.cos(turn),
    s = Math.sin(turn),
    at = (along: number): [number, number] => [x + c * own.ahead - s * along, y + s * own.ahead + c * along];
  return [...at(-own.half), ...at(own.half), 0, HIGH, own.name, SORT];
};
/** The counters that sell just now. The events write them, the shops read them. */
export const counters: { signs: Sign[]; silent: Sign[] } = { signs: [], silent: [] };
