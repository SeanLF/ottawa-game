import type { Inside } from "../inside";
import { covers } from "../inside/drawing.ts";
import type { Kind, Row } from "./finder.ts";

const KIND: Record<string, Kind> = { food: "food", service: "place", health: "place", sport: "place", toilets: "place" }, ALSO: Record<string, string> = { toilets: "Washroom; Restroom" };
const LISTED = new Set<Kind>(["shop", "food"]);
type Rooms = Pick<Inside["plan"], "outline" | "stories">;
export const shopsOf = (plan: Rooms): Row[] => plan.stories.flatMap(({ level, rooms }) => rooms.flatMap(({ name, group, at: [x, y] }): Row[] => {
  const called = name || (group === "toilets" ? "Toilets" : "");
  return called && group !== "empty" && group !== "back" ? [[called, ALSO[group] ?? "", KIND[group] ?? "shop", Math.round(x), Math.round(y), 0, null, level]] : [];
}));
export const withShops = (rows: Row[], plan: Rooms): Row[] => [...rows.filter(([, , kind, x, y]) => !LISTED.has(kind) || !covers(plan as Inside["plan"], x, y)), ...shopsOf(plan)];
