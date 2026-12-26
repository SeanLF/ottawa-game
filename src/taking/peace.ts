import { within } from "../design/polygon.ts";
import { inCrowd } from "../events/mass/areas.ts";
import { byGrave } from "./grave.ts";
import table from "./peace.json" with { type: "json" };

const hill = [table.hill as [number, number][]];
/** Which place without weapons this is, see peace.json, or null anywhere else. */
export const peaceAt = (at: { x: number; y: number }): "memorial" | "hill" | "crowd" | null => (byGrave(at, table.memorial) ? "memorial" : within(hill, at.x, at.y) ? "hill" : inCrowd(at.x, at.y, table.crowd) ? "crowd" : null);
export const atPeace = (at: { x: number; y: number }): boolean => peaceAt(at) !== null;
/** On 1 July nobody can steal anything in the crowd or beside it. */
export const nothingStolen = (at: { x: number; y: number }): boolean => inCrowd(at.x, at.y, table.crowd);
/** What he is told when he reaches for a weapon there. */
export const refusal = (place: "memorial" | "hill" | "crowd" | "inside" | "theft"): string => table.says[place];
