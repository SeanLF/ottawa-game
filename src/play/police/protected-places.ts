import { within } from "../../base/design/polygon-math.ts";
import { inCrowd } from "../../life/events/crowd-days/crowd-areas.ts";
import { goesOn } from "../../life/events/event-schedule.ts";
import table from "./protected-places.json" with { type: "json" };
import { byGrave } from "./war-memorial.ts";

const hill = [table.hill as [number, number][]];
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
export const noJoke = (at: { x: number; y: number }): boolean => {
  const place = peaceAt(at);
  return place === "memorial" || place === "hill";
};
export const nothingStolen = (at: { x: number; y: number }): boolean => inCrowd(at.x, at.y, table.crowd);
export const sworn = (costume: string, festive: boolean): boolean => festive || table.sworn.includes(costume);
export const refusal = (
  place: "memorial" | "hill" | "crowd" | "event" | "inside" | "theft" | "outfit" | "joke",
  costume = "",
): string =>
  (place === "outfit" ? (table.outfits as Record<string, string | undefined>)[costume] : undefined) ??
  table.says[place];
