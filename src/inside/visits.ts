import { among, pick } from "../cities/city.ts";
import type { Blueprint, Style } from "./blueprint.ts";

/** When somebody stands before its door. `always`: a city in which nothing ever closes. */
export interface When {
  style: Style;
  month: number;
  day: number;
  hour: number;
  always: boolean;
}
const dated = ([month, day]: readonly [number, number]): number => month * 100 + day;
/** When it opens next for visitors, while its season lasts; null when it waits for another season or city. */
export const opensFor = (
  { cities, visits }: Pick<Blueprint, "cities" | "visits">,
  { style, month, day, hour }: When,
): { days: number; hour: number } | null => {
  const now = dated([month, day]),
    season = among(cities, style)
      ? visits?.seasons.find(({ from, to }) =>
          dated(from) <= dated(to) ? now >= dated(from) && now <= dated(to) : now >= dated(from) || now <= dated(to),
        )
      : undefined;
  return season ? { days: hour < season.hours[0] ? 0 : 1, hour: season.hours[0] } : null;
};
/** What he is told at a door that is shut for him now; null when he can go in. A season that ends before it begins runs over the new year. */
export const turnedAway = (
  { cities, visits }: Pick<Blueprint, "cities" | "visits">,
  { style, month, day, hour, always }: When,
): string | null => {
  if (!among(cities, style)) return pick(visits?.away ?? {}, style) ?? null;
  if (!visits || always) return null;
  const now = dated([month, day]),
    season = visits.seasons.find(({ from, to }) =>
      dated(from) <= dated(to) ? now >= dated(from) && now <= dated(to) : now >= dated(from) || now <= dated(to),
    );
  return season && hour >= season.hours[0] && hour < season.hours[1] ? null : (season?.says ?? "");
};
