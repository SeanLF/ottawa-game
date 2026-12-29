import { z } from "zod";
import type { CityId } from "../contracts/city.ts";
import raw from "./ending.json" with { type: "json" };

const spot = z.strictObject({ at: z.tuple([z.number(), z.number()]), look: z.number() }),
  row = z.union([spot, z.strictObject({ serves: z.enum(["court", "hospital"]) })]),
  table = z
    .strictObject({
      why: z.string(),
      wait: z.number().positive(),
      slow: z.number().positive(),
      share: z.number().min(0).max(1),
      cities: z.record(z.string(), row),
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
  if (health <= 0) {
    const one = table.cities[city];
    return { place: one && "at" in one ? "hospital" : (one?.serves ?? "court"), how: "fade" };
  }
  return { place: "here", how: "stay" };
};
export const placeOf = (city: CityId): { at: [number, number]; look: number } | null => {
  const one = table.cities[city];
  return one && "at" in one ? { at: one.at as [number, number], look: one.look } : null;
};
export const slows = { seconds: table.slow, share: table.share };
export const lifts = (loaded: boolean, since: number, t: number): boolean => loaded || t - since >= table.wait;
