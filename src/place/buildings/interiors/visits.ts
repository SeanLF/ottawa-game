import { among, pick } from "../../../base/city-styles/city.ts";
import type { Blueprint, Style } from "./blueprint.ts";

export interface When {
  style: Style;
  month: number;
  day: number;
  hour: number;
  always: boolean;
}
const dated = ([month, day]: readonly [number, number]): number => month * 100 + day;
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
