import { slotOf } from "../taking/garage.ts";
import { pictureOf } from "../wheel/pictures.ts";
import type { Ware } from "./rules.ts";

const files = import.meta.glob<string>("./pictures/*.webp", { query: "?url", import: "default", eager: true });
/** Taken with src/wheel/shoot.ts of the models that stand in the city, each car in its own paint. What has none keeps its symbol. */
export const photoOf = ({ id, gives: { ride } }: Ware): string | undefined =>
  files[`./pictures/${id}.webp`] ?? (ride && pictureOf(slotOf(ride.model) ?? ""));
