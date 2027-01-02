import type { Sign } from "../../../place/buildings/building-models/shop-signs.ts";
import stalls from "../stalls.json" with { type: "json" };
import table from "./crews.json" with { type: "json" };

const KIND = "ribs_";
export const crewOf = (model: string): number =>
  model.startsWith(KIND) ? table.crews.findIndex((c) => c.id === model.slice(KIND.length)) : -1;
const HALF = 5.6,
  AHEAD = 2.1,
  HIGH = 1,
  SORT = "food_and_drink/restaurant/barbecue_restaurant";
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
export const counters: { signs: Sign[]; silent: Sign[] } = { signs: [], silent: [] };
