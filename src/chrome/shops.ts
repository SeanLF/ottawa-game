import type { Inside } from "../inside";
import { covers } from "../inside/drawing.ts";
import type { Kind, Row } from "./finder.ts";

const KIND: Record<string, Kind> = {
    food: "food",
    service: "place",
    health: "place",
    sport: "place",
    toilets: "place",
  },
  ALSO: Record<string, string> = { toilets: "Washroom; Restroom" };
const LISTED = new Set<Kind>(["shop", "food"]);
type Rooms = Pick<Inside["plan"], "outline" | "stories">;
const shopsOf = (plan: Rooms): Row[] =>
  plan.stories.flatMap(({ level, rooms }) =>
    rooms.flatMap(({ name, group, at: [x, y] }): Row[] => {
      const called = name || (group === "toilets" ? "Toilets" : "");
      return called && group !== "empty" && group !== "back"
        ? [[called, ALSO[group] ?? "", KIND[group] ?? "shop", Math.round(x), Math.round(y), 0, null, level]]
        : [];
    }),
  );
export const withShops = (rows: Row[], plan: Rooms): Row[] => [
  ...rows.filter(([, , kind, x, y]) => !LISTED.has(kind) || !covers(plan as Inside["plan"], x, y)),
  ...shopsOf(plan),
];
const NEAR = 100;
/** A shop that a stall of a market stands for is found at that stall. Another one of its name, elsewhere in the city, stays where it is. */
export const atStalls = (rows: Row[], stalled: readonly Row[]): Row[] =>
  rows.map((row) => {
    const to = LISTED.has(row[2])
      ? stalled.find(([name, , , x, y]) => name === row[0] && Math.hypot(x - row[3], y - row[4]) < NEAR)
      : undefined;
    return to ? [row[0], row[1], row[2], to[3], to[4], row[5], null, undefined, to[8]] : row;
  });
