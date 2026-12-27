import type { Folk, Person } from "../people/folk";
import type { Body } from "../games/zombies/gun.ts";
import type { Parked, Ride, Traffic } from "../traffic/traffic";

/** How much higher he sits than he would stand, how far he leans over the bars, and where the bicycle comes to lie beside him, in metres. */
const SADDLE = 0.12,
  LEANS = 0.2,
  ASIDE = 0.8,
  TURNS = 0.6;
type Seat = Pick<Ride, "x" | "y" | "z" | "dx" | "dy"> & { rider: { child?: unknown } | null };
/** Whether a shot or a blow can bring down who sits there. Nobody with a child behind the saddle and nobody who is spared: it goes past them. */
export const mayFall = ({ rider }: Pick<Seat, "rider">, spared: boolean): boolean =>
  rider !== null && !rider.child && !spared;
/** His body on the saddle, as a shot meets it. */
export const onSaddle = ({ x, y, z, dx, dy }: Omit<Seat, "rider">): Body => ({
  x,
  y,
  z: z + SADDLE,
  face: Math.atan2(dy, dx),
  size: 1,
  lean: LEANS,
});
/** Beside him, on the side the blow came from: he goes one way and the bicycle the other. */
export const beside = (
  { x, y, dx, dy }: Pick<Seat, "x" | "y" | "dx" | "dy">,
  way: { x: number; y: number },
): { x: number; y: number; face: number } => {
  const side = way.x * -dy + way.y * dx > 0 ? -1 : 1;
  return { x: x - dy * ASIDE * side, y: y + dx * ASIDE * side, face: Math.atan2(dy, dx) + TURNS * side };
};
/** He comes off his bicycle: it lies in the street, and he is somebody on foot who can be hit like anybody else. */
export const unseat = (
  street: Pick<Traffic, "take" | "park">,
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
