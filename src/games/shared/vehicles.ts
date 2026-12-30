import type { Car } from "../paintball/field.ts";

export interface Hull extends Car {
  fleet?: string;
  model?: string;
}
export interface ParkedLike {
  x: number;
  y: number;
  z: number;
  face: number;
  model?: string;
  kind?: number;
  yard?: { list: readonly { id?: string; front: number; rear: number; wide: number; tall: number }[] };
  car?: Hull;
  tail?: Hull;
}
export interface Fleets<T> {
  rides?: readonly T[];
  parked?: readonly (T | ParkedLike)[];
  buses?: readonly T[];
  machines?: readonly T[];
}
const made = new WeakMap<object, Hull>();
const stood = (one: Hull | ParkedLike): Hull[] => {
  if ("front" in one) return [one];
  if (one.car) return one.tail ? [one.car, one.tail] : [one.car];
  const row = one.yard?.list[one.kind ?? -1];
  if (!row) return [];
  const known = made.get(one);
  if (known) return [known];
  const hull: Hull = {
    x: one.x,
    y: one.y,
    z: one.z,
    dx: Math.cos(one.face),
    dy: Math.sin(one.face),
    front: row.front,
    rear: row.rear,
    wide: row.wide,
    tall: row.tall,
    model: one.model ?? row.id,
  };
  made.set(one, hull);
  return [hull];
};
export const everyVehicle = ({ rides = [], parked = [], buses = [], machines = [] }: Fleets<Hull>): Hull[] => {
  const all = [...rides, ...parked.flatMap(stood), ...buses, ...machines],
    seen = new Set<Hull>();
  return all.filter((one) => {
    if (seen.has(one)) return false;
    seen.add(one);
    return true;
  });
};
