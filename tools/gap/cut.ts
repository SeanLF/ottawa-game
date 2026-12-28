import { placed, type Triple } from "./placed.ts";

export interface Cut {
  half: number;
  y: number[];
  z: number[];
}
export interface Slots {
  turn: number;
  slots: number[];
  cut: Cut[];
}
const SIDES = [0, 90, 180, 270];
export const inSlot = (at: Triple, { turn, slots, cut }: Slots): boolean => {
  const own = placed(at, -turn);
  return SIDES.some((side) => {
    const [x, y, z] = placed(own, side);
    return cut.some(
      (c) => y > c.y[0] && y < c.y[1] && z > c.z[0] && z < c.z[1] && slots.some((s) => Math.abs(x - s) < c.half),
    );
  });
};
