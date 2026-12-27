import { cityOf } from "../cities/city.ts";
import type { State } from "../core/world.ts";

export type List = State["style"] | "chase" | "oldchase" | "live" | "favourites";
/** What he listens to: what fits the city, the radio of Ottawa as it is on the air, one city's songs wherever he is, or the songs he likes best. */
export const STATIONS = ["fits", "live", "today", "solarpunk", "cyberpunk", "old", "favourites"] as const;
export type Station = (typeof STATIONS)[number];
/** A station he chose himself plays on while they chase him. */
export const wanted = (style: State["style"], chased: boolean, station: Station = "fits"): List =>
  station !== "fits" ? station : ((chased ? cityOf(style).chase : cityOf(style).music) as List);
/** How often he may skip a song before it stays away, and how many of a list have to be left. */
const ENOUGH = 2,
  LEFT = 3;
export type Skips = Readonly<Record<string, number>>;
export const skipped = (all: Skips, id: string): Skips => ({ ...all, [id]: (all[id] ?? 0) + 1 });
export const away = (all: Skips, id: string): boolean => (all[id] ?? 0) >= ENOUGH;
/** The songs of a list that he has not sent away; all of them again when hardly any are left. */
export const liked = <T extends { id: string }>(list: readonly T[], all: Skips): readonly T[] => {
  const rest = list.filter((s) => !away(all, s.id));
  return rest.length < Math.min(LEFT, list.length) ? list : rest;
};
/** Any song but the one before it. `roll` is from 0 to 1. */
export const next = <T extends { id: string }>(all: readonly T[], last: string | undefined, roll: number): T => {
  const fresh = all.filter((s) => s.id !== last),
    from = fresh.length ? fresh : all;
  return from[Math.min(from.length - 1, Math.floor(roll * from.length))];
};
/** A heart given or taken back. */
export const loves = (all: readonly string[], id: string): string[] =>
  all.includes(id) ? all.filter((one) => one !== id) : [...all, id];
/** "Never play this", and taking it back. */
export const bans = (all: Skips, id: string): Skips => {
  if (!away(all, id)) return { ...all, [id]: ENOUGH };
  const { [id]: _, ...rest } = all;
  return rest;
};
/** What plays next: the song he asked for when it is on this list, or else another one that he has not sent away. */
export const upcoming = <T extends { id: string }>(
  all: readonly T[],
  sent: Skips,
  asked: string | null,
  last: string | undefined,
  roll: number,
): T => all.find((s) => s.id === asked) ?? next(liked(all, sent), last, roll);
/** One step back through what has played: the song before, or the only one once more. */
export const back = (played: readonly string[]): { played: string[]; asked: string | null } => ({
  played: played.slice(0, -2),
  asked: played.at(-2) ?? played.at(-1) ?? null,
});
/** The quick player of the pad: what it plays from, as it is laid out. */
export type Mode = "songs" | "radio" | "off";
/** What the quick player turns through. */
export const MODES: readonly Mode[] = ["songs", "radio", "off"];
/** The one `by` places on, round and round. */
export const around = <T>(all: readonly T[], now: T, by: number): T =>
  all[(((Math.max(0, all.indexOf(now)) + by) % all.length) + all.length) % all.length];
/** The lists of songs he can flick through: favourites once there is one. */
export const shelf = (loved: readonly string[]): readonly Exclude<Station, "live">[] =>
  STATIONS.filter((s): s is Exclude<Station, "live"> => s !== "live" && (s !== "favourites" || loved.length > 0));
