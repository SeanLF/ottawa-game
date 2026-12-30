import { chance } from "../core/chance.ts";
import { BODY_SPECS, carSeats } from "../../vendor/slop-newyork/cars.js";
import raw from "./riding.json" with { type: "json" };
import type { Place } from "./sitting.ts";

interface Row {
  spec: keyof typeof BODY_SPECS;
  scale?: number[];
  along: number;
  rear: number;
}
export interface Seat {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pose: Place;
  seed: number;
}
const rows = raw.smooth as unknown as Record<string, Row | undefined>;
export const seatsFor = (model: string, own: number): Seat[] => {
  const row = rows[model];
  if (!row) return [];
  const spec = BODY_SPECS[row.spec];
  if (!spec) return [];
  const [sx, sy, sz] = row.scale ?? [1, 1, 1],
    seats = carSeats(spec);
  if (!seats.length) return [];
  const first = seats[0],
    out: Seat[] = [{ x: first.left * sx, y: first.y * sy, z: first.z * sz, yaw: 0, pose: "drive", seed: own + 1 }];
  if (chance(own, 32) < row.along)
    out.push({ x: first.right * sx, y: first.y * sy, z: first.z * sz, yaw: 0, pose: "sit", seed: own + 2 });
  if (seats.length > 1 && chance(own, 33) < row.rear) {
    const back = seats[1];
    out.push({
      x: back.right * sx,
      y: back.y * sy,
      z: back.z * sz,
      yaw: 0,
      pose: chance(own, 34) < 0.25 ? "phone" : "sit",
      seed: own + 3,
    });
  }
  return out;
};
