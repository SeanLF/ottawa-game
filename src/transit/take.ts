import { z } from "zod";
import { bendy } from "./joint.ts";
import raw from "./take.json" with { type: "json" };

const metres = z.number().positive();
export const busTake = z
  .strictObject({
    reach: metres,
    pace: metres,
    coach: z.strictObject({
      id: z.literal("citybus"),
      long: metres,
      wide: metres,
      tall: metres,
      front: metres,
      rear: z.number().negative(),
      base: metres,
      paints: z.literal(false),
    }),
    curb: z.strictObject({ first: metres, step: metres, across: metres, grace: metres }),
    says: z.literal("Steal the bus"),
    /** To whoever sits in it. */ inside: z.literal("Take the wheel"),
  })
  .parse(raw);
export const busModels = [busTake.coach, bendy];
export interface BusSide {
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  front: number;
  rear: number;
  wide: number;
  v: number;
}
export interface BusOffer {
  key: object;
  model: "citybus" | "bendy";
  x: number;
  y: number;
  take: () => {
    x: number;
    y: number;
    z: number;
    face: number;
    own: number;
    joint?: number;
    door: { x: number; y: number };
    passengers: string[];
  } | null;
}
/** The bus whose wheel he took from his seat, until src/taking/index.ts puts him behind it. */
export const helmed: { asks: BusOffer | null } = { asks: null };
export const cabSide = (bus: BusSide, door: number, at: { x: number; y: number }, seen: number) => {
  if (Math.abs(bus.v) > busTake.pace || seen < 0.9) return null;
  const x = bus.x + bus.dx * door,
    y = bus.y + bus.dy * door,
    side = (at.y - y) * bus.dx - (at.x - x) * bus.dy < 0 ? -1 : 1;
  const spot = { x: x - (bus.dy * side * bus.wide) / 2, y: y + (bus.dx * side * bus.wide) / 2 };
  return Math.hypot(spot.x - at.x, spot.y - at.y) <= busTake.reach ? spot : null;
};
export const busCentre = (bus: BusSide) => {
  const shift = (bus.front + bus.rear) / 2;
  return { x: bus.x + bus.dx * shift, y: bus.y + bus.dy * shift, z: bus.z, face: Math.atan2(bus.dy, bus.dx) };
};
