import type { Car } from "../paintball/field.ts";

export interface Hull extends Car {
  fleet?: string;
  model?: string;
}
export interface Fleets<T> {
  rides?: readonly T[];
  parked?: readonly T[];
  buses?: readonly T[];
  machines?: readonly T[];
}
export const everyVehicle = ({ rides = [], parked = [], buses = [], machines = [] }: Fleets<Hull>): Hull[] => {
  const all = [...rides, ...parked, ...buses, ...machines],
    seen = new Set<Hull>();
  return all.filter((one) => {
    if (seen.has(one)) return false;
    seen.add(one);
    return true;
  });
};
