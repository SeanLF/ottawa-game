import { z } from "zod";
import raw from "./vehicles.json" with { type: "json" };

const mass = z.number().positive(),
  name = z.string().min(1),
  row = z.strictObject({ mass });

export const wheel = z.strictObject({
  at: z.tuple([z.number(), z.number(), z.number()]),
  radius: z.number().positive(),
  steer: z.boolean(),
});
export type Wheel = z.infer<typeof wheel>;

const { models, riders, fleets, holds } = z
  .strictObject({
    models: z.record(name, row),
    riders: z.record(name, z.union([mass, name])),
    fleets: z.record(name, name),
    holds: z.number().min(1),
  })
  .refine(
    ({ models, riders, fleets }) =>
      [...Object.values(riders), ...Object.values(fleets)].every(
        (value) => typeof value === "number" || Object.hasOwn(models, value),
      ),
    "Every mass reference must name a model",
  )
  .parse(raw);

export const modelMass = (model = ""): number | undefined => {
  let id = model;
  while (id) {
    if (Object.hasOwn(models, id)) return models[id].mass;
    const suffix = id.lastIndexOf("-");
    if (suffix < 0) break;
    id = id.slice(0, suffix);
  }
  return undefined;
};
export const riderMass = (ride: string): number => {
  const value = Object.hasOwn(riders, ride) ? riders[ride] : riders.walk;
  return typeof value === "number" ? value : models[value].mass;
};
export const fleetMass = (fleet: string): number =>
  Object.hasOwn(fleets, fleet) ? models[fleets[fleet]].mass : riderMass("car");
export const pushShare = (mine: number, theirs: number): number =>
  mine >= theirs * holds ? 0 : theirs >= mine * holds ? 1 : theirs / (mine + theirs);
