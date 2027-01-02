import { z } from "zod";
import type { Mount } from "../player/current-vehicle.ts";
import type { Vehicle } from "../player/move.ts";
import { savedPaint } from "./paint.ts";

const KEY = "under him",
  row = z.strictObject({
    ride: z.string(),
    model: z.string(),
    paint: savedPaint,
    own: z.boolean(),
    bare: z.boolean().optional(),
  });
const WITHOUT = ["carriage", "horse"];
export interface Under {
  mount: Mount;
  own: boolean;
}
export const read = (text: string | null, ride: string, known: (model: string) => string | undefined): Under | null => {
  try {
    const { data } = row.safeParse(JSON.parse(text ?? "null"));
    return data && data.ride === ride && known(data.model) === ride
      ? {
          mount: { ride: data.ride as Vehicle, model: data.model, paint: data.paint, ...(data.bare && { bare: true }) },
          own: data.own,
        }
      : null;
  } catch {
    return null;
  }
};
export const write = (now: Mount | null, own: boolean): string | null =>
  now && !now.team && !WITHOUT.includes(now.ride)
    ? JSON.stringify({ ride: now.ride, model: now.model, paint: now.paint, own, bare: now.bare })
    : null;
export const kept = (): string | null => localStorage.getItem(KEY);
export const keeps = (text: string | null): void => {
  if (text === null) localStorage.removeItem(KEY);
  else
    try {
      localStorage.setItem(KEY, text);
    } catch (e) {
      console.warn("no room for what he drives", String(e));
    }
};
