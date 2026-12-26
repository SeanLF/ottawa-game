import { within } from "../design/polygon.ts";
import { byGrave } from "./grave.ts";
import table from "./peace.json" with { type: "json" };

const hill = [table.hill as [number, number][]];
/** Which place without weapons this is, see peace.json, or null anywhere else. */
export const peaceAt = (at: { x: number; y: number }): "memorial" | "hill" | null => (byGrave(at, table.memorial) ? "memorial" : within(hill, at.x, at.y) ? "hill" : null);
export const atPeace = (at: { x: number; y: number }): boolean => peaceAt(at) !== null;
/** What he is told when he reaches for a weapon there. */
export const refusal = (place: "memorial" | "hill" | "inside"): string => table.says[place];
