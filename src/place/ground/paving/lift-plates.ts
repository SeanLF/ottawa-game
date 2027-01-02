import type { Mark } from "../roads/road-markings.ts";
import { type Plate, standing } from "./kerb-height.ts";

declare module "../city-blocks/block.ts" {
  interface Block {
    marks?: Mark[];
  }
}

const plates = new WeakMap<object, Plate>();
let active = false;

export const setLiftActive = (on: boolean): void => {
  active = on;
};

export const putLift = (block: object, plate: Plate): void => {
  plates.set(block, plate);
};

export const dropLift = (block: object): void => {
  plates.delete(block);
};

export const liftOf = (block: object, x: number, y: number): number => {
  if (!active) return 0;
  const plate = plates.get(block);
  return plate ? standing(plate, x, y) : 0;
};
