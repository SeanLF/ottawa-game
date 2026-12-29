import { z } from "zod";
import type { CityId } from "../contracts/city.ts";
import raw from "./ending.json" with { type: "json" };

const table = z
  .strictObject({
    why: z.string(),
    wait: z.number().positive(),
    cities: z.record(z.string(), z.strictObject({ serves: z.enum(["court", "hospital"]) })),
  })
  .parse(raw);
export type Cause = "arrest" | "down" | "fall";
export type Place = "court" | "hospital" | "here";
export type How = "fade" | "stay";
export interface Ending {
  place: Place;
  how: How;
}
export const ending = (cause: Cause, health: number, city: CityId): Ending => {
  if (cause === "arrest") return { place: "court", how: "fade" };
  if (health <= 0) return { place: table.cities[city]?.serves ?? "court", how: "fade" };
  return { place: "here", how: "stay" };
};
export const lifts = (loaded: boolean, since: number, t: number): boolean => loaded || t - since >= table.wait;
