import type { Stands } from "../../place/buildings/interiors/fall.ts";
import type { Inside } from "../../place/buildings/interiors/index.ts";
import type { Trip } from "./trip.ts";

interface His extends Omit<Stands, "eye" | "lift"> {
  eye: number | null;
  firm: boolean;
}
type Me = Readonly<Record<"x" | "y" | "lift", number>> & { indoors?: number | null };
export const storeys = (me: Me, his: () => His) => {
  const stands = (room: Inside): Stands => {
    const { eye, hop, high } = his();
    return { eye: eye ?? room.walk.story(me.indoors ?? 0).floor, lift: me.lift, hop, high };
  };
  return {
    floor: (room: Inside, trip: Trip | null): number =>
      trip?.z0 !== undefined && trip.z1 !== undefined
        ? trip.z0 + (trip.z1 - trip.z0) * trip.t
        : (room.footing(me.x, me.y, stands(room)) ?? his().eye ?? 0),
    free: (room: Inside, x: number, y: number): boolean =>
      his().firm ? room.ground(x, y, his().eye ?? 0) !== null : room.may([me.x, me.y], [x, y], stands(room)),
  };
};
