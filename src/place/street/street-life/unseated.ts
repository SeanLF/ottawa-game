import type { Folk } from "../../../life/people/crowd.ts";
import type { Person } from "../../../life/people/person.ts";
import type { Parked, ParkingLot, Ride } from "../../../life/traffic/ride.ts";
import type { Body } from "../../../play/games/zombies/gun-state.ts";

const SADDLE = 0.12,
  LEANS = 0.2,
  ASIDE = 0.8,
  TURNS = 0.6;
type Seat = Pick<Ride, "x" | "y" | "z" | "dx" | "dy"> & { rider: { child?: unknown } | null };
export const mayFall = ({ rider }: Pick<Seat, "rider">, spared: boolean): boolean =>
  rider !== null && !rider.child && !spared;
export const onSaddle = ({ x, y, z, dx, dy }: Omit<Seat, "rider">): Body => ({
  x,
  y,
  z: z + SADDLE,
  face: Math.atan2(dy, dx),
  size: 1,
  lean: LEANS,
});
export const beside = (
  { x, y, dx, dy }: Pick<Seat, "x" | "y" | "dx" | "dy">,
  way: { x: number; y: number },
): { x: number; y: number; face: number } => {
  const side = way.x * -dy + way.y * dx > 0 ? -1 : 1;
  return { x: x - dy * ASIDE * side, y: y + dx * ASIDE * side, face: Math.atan2(dy, dx) + TURNS * side };
};
export const unseat = (
  street: Pick<ParkingLot, "take" | "park">,
  crowd: Pick<Folk, "alight">,
  ride: Ride,
  way: { x: number; y: number },
): { who: Person | null; bike: Parked | null } | null => {
  const lies = beside(ride, way),
    got = street.take(ride);
  if (!got) return null;
  return {
    who: crowd.alight(got.rider, { x: got.x, y: got.y, z: got.z, face: got.face }),
    bike: street.park({ model: got.model, paint: got.paint, z: got.z, lies: true, ...lies }),
  };
};
