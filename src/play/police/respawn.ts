import { z } from "zod";
import type { CityId } from "../../base/contracts/city.ts";
import raw from "./respawn.json" with { type: "json" };

const spot = z.strictObject({ at: z.tuple([z.number(), z.number()]), look: z.number() }),
  row = z.union([spot, z.strictObject({ serves: z.enum(["court", "hospital"]) })]),
  table = z
    .strictObject({
      why: z.string(),
      wait: z.number().positive(),
      least: z.number().positive(),
      near: z.number().positive(),
      slow: z.number().positive(),
      share: z.number().min(0).max(1),
      cities: z.record(z.string(), row),
    })
    .parse(raw);
export type Cause = "arrest" | "down" | "fall";
type Place = "court" | "hospital" | "here";
type How = "fade" | "stay";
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
export const lifts = ({
  open,
  far,
  loaded,
  since,
  t,
}: {
  open: boolean;
  far: number;
  loaded: boolean;
  since: number;
  t: number;
}): boolean => t - since >= table.wait || (t - since >= table.least && open && far < table.near && loaded);
