import { BODY_SPECS, carSeats } from "../../../vendor/slop-newyork/cars.js";
import { chance } from "../../base/core/hash-noise.ts";
import aboard from "./aboard.json" with { type: "json" };
import raw from "./riding.json" with { type: "json" };
import type { Place } from "./sitting.ts";

interface Row {
  spec: keyof typeof BODY_SPECS;
  scale?: number[];
  drop?: number;
  rearForward?: number;
  feet: number;
  along: number;
  rear: number;
}
export interface Seat {
  x: number;
  y: number;
  z: number;
  feet: number;
  yaw: number;
  pose: Place;
  seed: number;
}
type Spec = (typeof BODY_SPECS)[keyof typeof BODY_SPECS];
const rows: Record<string, Row | undefined> = raw.smooth as Record<string, Row>;
export const seatedBody = (model: string, spec: Spec): Spec => {
  const row = rows[model];
  if (!row) return spec;
  const [sx, sy, sz] = row.scale ?? [1, 1, 1],
    { radius, up, ahead } = aboard.grip,
    wheel = { radius: radius / sx, up: up / sy, ahead: ahead / sz };
  const seats = spec.interior.seats.map((z, i) => (i === 1 ? z + (row.rearForward ?? 0) : z));
  return { ...spec, interior: { ...spec.interior, seats, drop: row.drop ?? 0, wheel } };
};
const cushions = new Map(
  Object.keys(rows).map((model) => {
    const row = rows[model]!,
      [sx, sy, sz] = row.scale ?? [1, 1, 1],
      seats = carSeats(seatedBody(model, BODY_SPECS[row.spec])).map(({ left, right, y, z }) => ({
        left: left * sx,
        right: right * sx,
        y: y * sy,
        z: z * sz,
      }));
    return [model, seats];
  }),
);
export const seatsFor = (model: string, own: number): Seat[] => {
  const row = rows[model],
    seats = cushions.get(model);
  if (!row || !seats?.length) return [];
  const first = seats[0],
    out: Seat[] = [{ x: first.left, y: first.y, z: first.z, feet: row.feet, yaw: 0, pose: "drive", seed: own + 1 }];
  if (chance(own, 32) < row.along)
    out.push({ x: first.right, y: first.y, z: first.z, feet: row.feet, yaw: 0, pose: "sit", seed: own + 2 });
  if (seats.length > 1 && chance(own, 33) < row.rear) {
    const back = seats[1];
    out.push({
      x: back.right,
      y: back.y,
      z: back.z,
      feet: row.feet,
      yaw: 0,
      pose: chance(own, 34) < 0.25 ? "phone" : "sit",
      seed: own + 3,
    });
  }
  return out;
};
