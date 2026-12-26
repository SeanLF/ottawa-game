import type { State } from "../world.ts";

export type List = State["style"] | "chase" | "oldchase" | "live";
/** What he listens to: what fits the city, the radio of Ottawa as it is on the air, or one city's songs wherever he is. */
export const STATIONS = ["fits", "live", "today", "solarpunk", "cyberpunk", "old"] as const;
export type Station = (typeof STATIONS)[number];
export const after = (now: Station): Station => STATIONS[(STATIONS.indexOf(now) + 1) % STATIONS.length];
/** A station he chose himself plays on while they chase him. */
export const wanted = (style: State["style"], chased: boolean, station: Station = "fits"): List => (station !== "fits" ? station : !chased ? style : style === "old" ? "oldchase" : "chase");
/** How often he may skip a song before it stays away, and how many of a list have to be left. */
const ENOUGH = 2, LEFT = 3;
export type Skips = Readonly<Record<string, number>>;
export const skipped = (all: Skips, id: string): Skips => ({ ...all, [id]: (all[id] ?? 0) + 1 });
export const away = (all: Skips, id: string): boolean => (all[id] ?? 0) >= ENOUGH;
/** The songs of a list that he has not sent away; all of them again when hardly any are left. */
export const liked = <T extends { id: string }>(list: readonly T[], all: Skips): readonly T[] => { const rest = list.filter((s) => !away(all, s.id)); return rest.length < Math.min(LEFT, list.length) ? list : rest; };
/** Any song but the one before it. `roll` is from 0 to 1. */
export const next = <T extends { id: string }>(all: readonly T[], last: string | undefined, roll: number): T => {
  const fresh = all.filter((s) => s.id !== last), from = fresh.length ? fresh : all;
  return from[Math.min(from.length - 1, Math.floor(roll * from.length))];
};
