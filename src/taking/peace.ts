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
/** Whoever wears the country on his chest does nothing wrong in it, wherever he is: neither in these outfits nor in what 1 July dresses him in. */
export const sworn = (costume: string, festive: boolean): boolean => festive || table.sworn.includes(costume);
/** What he is told when he reaches for a weapon there. */
export const refusal = (place: "memorial" | "hill" | "crowd" | "inside" | "theft" | "outfit"): string => table.says[place];
