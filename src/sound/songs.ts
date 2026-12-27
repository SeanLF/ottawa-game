import { cityOf } from "../cities/city.ts";
import type { State } from "../core/world.ts";

export type List = State["style"] | "chase" | "oldchase" | "live" | "favourites";
export const STATIONS = ["fits", "live", "today", "solarpunk", "cyberpunk", "old", "favourites"] as const;
export type Station = (typeof STATIONS)[number];
export const wanted = (style: State["style"], chased: boolean, station: Station = "fits"): List =>
  station !== "fits" ? station : ((chased ? cityOf(style).chase : cityOf(style).music) as List);
const ENOUGH = 2,
  LEFT = 3;
export type Skips = Readonly<Record<string, number>>;
export const skipped = (all: Skips, id: string): Skips => ({ ...all, [id]: (all[id] ?? 0) + 1 });
export const away = (all: Skips, id: string): boolean => (all[id] ?? 0) >= ENOUGH;
export const liked = <T extends { id: string }>(list: readonly T[], all: Skips): readonly T[] => {
  const rest = list.filter((s) => !away(all, s.id));
  return rest.length < Math.min(LEFT, list.length) ? list : rest;
};
export const next = <T extends { id: string }>(all: readonly T[], last: string | undefined, roll: number): T => {
  const fresh = all.filter((s) => s.id !== last),
    from = fresh.length ? fresh : all;
  return from[Math.min(from.length - 1, Math.floor(roll * from.length))];
};
export const loves = (all: readonly string[], id: string): string[] =>
  all.includes(id) ? all.filter((one) => one !== id) : [...all, id];
export const bans = (all: Skips, id: string): Skips => {
  if (!away(all, id)) return { ...all, [id]: ENOUGH };
  const { [id]: _, ...rest } = all;
  return rest;
};
export const upcoming = <T extends { id: string }>(
  all: readonly T[],
  sent: Skips,
  asked: string | null,
  last: string | undefined,
  roll: number,
): T => all.find((s) => s.id === asked) ?? next(liked(all, sent), last, roll);
export const back = (played: readonly string[]): { played: string[]; asked: string | null } => ({
  played: played.slice(0, -2),
  asked: played.at(-2) ?? played.at(-1) ?? null,
});
export type Mode = "songs" | "radio" | "off";
export const MODES: readonly Mode[] = ["songs", "radio", "off"];
export const around = <T>(all: readonly T[], now: T, by: number): T =>
  all[(((Math.max(0, all.indexOf(now)) + by) % all.length) + all.length) % all.length];
export const shelf = (loved: readonly string[]): readonly Exclude<Station, "live">[] =>
  STATIONS.filter((s): s is Exclude<Station, "live"> => s !== "live" && (s !== "favourites" || loved.length > 0));
