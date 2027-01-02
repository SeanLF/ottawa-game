import { pictureOf } from "../../face/wheel/pictures.ts";
import { slotOf } from "../taking/garage.ts";
import type { Ware } from "./rules.ts";

const files = import.meta.glob<string>("./pictures/*.webp", { query: "?url", import: "default", eager: true });
export const photoOf = ({ id, gives: { ride } }: Ware): string | undefined =>
  files[`./pictures/${id}.webp`] ?? (ride && pictureOf(slotOf(ride.model) ?? ""));
