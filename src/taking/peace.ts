import { within } from "../design/polygon.ts";
import { inCrowd } from "../events/mass/areas.ts";
import { goesOn } from "../events/on.ts";
import { byGrave } from "./grave.ts";
import table from "./peace.json" with { type: "json" };

const hill = [table.hill as [number, number][]];
/** Which place without weapons this is, see peace.json, or null anywhere else. */
export const peaceAt = (at: { x: number; y: number }): "memorial" | "hill" | "crowd" | "event" | null =>
  byGrave(at, table.memorial)
    ? "memorial"
    : within(hill, at.x, at.y)
      ? "hill"
      : inCrowd(at.x, at.y, table.crowd)
        ? "crowd"
        : goesOn(at.x, at.y, table.event)
          ? "event"
          : null;
export const atPeace = (at: { x: number; y: number }): boolean => peaceAt(at) !== null;
/** Where nobody even pretends: people were shot there. A finger does no harm in a crowd or at an event. */
export const noJoke = (at: { x: number; y: number }): boolean => {
  const place = peaceAt(at);
  return place === "memorial" || place === "hill";
};
/** On 1 July nobody can steal anything in the crowd or beside it. */
export const nothingStolen = (at: { x: number; y: number }): boolean => inCrowd(at.x, at.y, table.crowd);
/** Whoever is dressed to protect people does nothing wrong in it, wherever he is, and neither does he in what 1 July dresses him in. */
export const sworn = (costume: string, festive: boolean): boolean => festive || table.sworn.includes(costume);
/** What he is told when he reaches for a weapon there. */
export const refusal = (
  place: "memorial" | "hill" | "crowd" | "event" | "inside" | "theft" | "outfit" | "joke",
  costume = "",
): string =>
  (place === "outfit" ? (table.outfits as Record<string, string | undefined>)[costume] : undefined) ??
  table.says[place];
