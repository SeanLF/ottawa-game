import type { CityId } from "./city.ts";

export type List = CityId | "chase" | "oldchase" | "live" | "favourites";
export const STATIONS = ["fits", "live", "today", "solarpunk", "cyberpunk", "old", "favourites"] as const;
export type Station = (typeof STATIONS)[number];
export type Mode = "songs" | "radio" | "off";
