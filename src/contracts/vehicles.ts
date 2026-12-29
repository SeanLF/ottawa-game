import { z } from "zod";
import raw from "./vehicles.json" with { type: "json" };

const mass = z.number().positive(),
  name = z.string().min(1),
  point = z.tuple([z.number(), z.number(), z.number()]),
  lens = z.tuple([mass, mass, z.number(), mass, mass]),
  lensPair = z.strictObject({ head: lens.optional(), tail: lens.optional() }),
  colour = z.tuple([z.number(), z.number(), z.number(), z.number()]),
  lack = z.strictObject({ why: name }),
  lamp = z.union([z.literal(true), lack]),
  row = z.strictObject({
    mass,
    driver: name,
    beacon: z.union([z.array(point).min(1), name]).optional(),
    flash: z.enum(["bar", "stop", "sweep"]).optional(),
    brake: lamp,
    turn: lamp,
  });

const wheel = z.strictObject({
  at: point,
  radius: z.number().positive(),
  steer: z.boolean(),
});
export type Wheel = z.infer<typeof wheel>;

const { models, riders, fleets, holds, lenses } = z
  .strictObject({
    models: z.record(name, row),
    riders: z.record(name, z.union([mass, name])),
    fleets: z.record(name, name),
    holds: z.number().min(1),
    lenses: z.strictObject({ head: colour, tail: colour, models: z.record(name, lensPair) }),
  })
  .refine(
    ({ models, riders, fleets }) =>
      [...Object.values(riders), ...Object.values(fleets)].every(
        (value) => typeof value === "number" || Object.hasOwn(models, value),
      ),
    "Every mass reference must name a model",
  )
  .refine(
    ({ models, lenses }) =>
      Object.keys(lenses.models).every((id) => Object.hasOwn(models, id)) &&
      Object.values(models).every(
        ({ beacon, flash }) =>
          (beacon === undefined) === (flash === undefined) &&
          (typeof beacon !== "string" || (Object.hasOwn(models, beacon) && Array.isArray(models[beacon].beacon))),
      ),
    "Light references must name a model",
  )
  .parse(raw);

const rowOf = (model: string) => {
  let id = model;
  while (id) {
    if (Object.hasOwn(models, id)) return models[id];
    const suffix = id.lastIndexOf("-");
    if (suffix < 0) break;
    id = id.slice(0, suffix);
  }
  return undefined;
};
export const modelMass = (model = ""): number | undefined => rowOf(model)?.mass;
export const driverNameOf = (model: string): string | undefined => rowOf(model)?.driver;
export const riderMass = (ride: string): number => {
  const value = Object.hasOwn(riders, ride) ? riders[ride] : riders.walk;
  return typeof value === "number" ? value : models[value].mass;
};
export const fleetMass = (fleet: string): number =>
  Object.hasOwn(fleets, fleet) ? models[fleets[fleet]].mass : riderMass("car");
export const pushShare = (mine: number, theirs: number): number =>
  mine >= theirs * holds ? 0 : theirs >= mine * holds ? 1 : theirs / (mine + theirs);

export const lensOf = (id: string): z.infer<typeof lensPair> | undefined =>
  Object.hasOwn(lenses.models, id) ? lenses.models[id] : undefined;
export const lensSettings = lenses;
export const beaconsOf = (id: string): [number, number, number][] | undefined => {
  const beacon = Object.hasOwn(models, id) ? models[id].beacon : undefined;
  const positions = typeof beacon === "string" ? models[beacon].beacon : beacon;
  return Array.isArray(positions) ? positions : undefined;
};
export const flashOf = (id: string) => (Object.hasOwn(models, id) ? models[id].flash : undefined);
export const turningOf = <T>(id: string, own: T) =>
  flashOf(id) === undefined ? own : flashOf(id) === "sweep" ? beaconsOf(id) : undefined;
const lampsOf = (id: string, which: "brake" | "turn"): boolean => rowOf(id)?.[which] === true;
export const brakeOf = (id: string): boolean => lampsOf(id, "brake");
export const turnOf = (id: string): boolean => lampsOf(id, "turn");
