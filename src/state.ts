import { z } from "zod";
import table from "./games/games.json" with { type: "json" };
import rides from "./player/rides.json" with { type: "json" };

const shown = z.object({ transit: z.boolean().default(true), cars: z.boolean(), bikes: z.boolean(), people: z.boolean() });
export const shape = z.object({
  style: z.enum(["today", "solarpunk"]).default("today"), now: z.boolean().default(false), month: z.number().min(1).max(12).multipleOf(1).default(7), hour: z.number().min(0).max(24).default(9.6),
  layers: z.object({ today: shown, solarpunk: shown }).default({ today: { transit: true, cars: true, bikes: true, people: true }, solarpunk: { transit: true, cars: false, bikes: true, people: true } }),
  camera: z.enum(["eyes", "shoulder", "photo"]).default("eyes"), ride: z.enum(Object.keys(rides) as (keyof typeof rides)[]).default("walk"),
  game: z.enum(["none", ...(Object.keys(table) as (keyof typeof table)[])]).default("none"), mounties: z.boolean().default(true), vibration: z.boolean().default(true),
});
export type State = z.infer<typeof shape>;
const known = (all: object): object => Object.fromEntries(Object.entries(all).filter(([k, v]) => k in shape.shape && shape.shape[k as keyof State].safeParse(v).success));
export const restored = (was: object, asked: object): State => shape.parse({ ...known(was), ...known(asked) });
