import { shows } from "../cities/city";
import { uni } from "./core";
import { beforeFront } from "../draw/wave";
import { world } from "./world";

/** Whether the city of the 1890s stands: no engines, no phones, and horses in the street. */
export const past = (x?: number, y?: number): boolean => {
  const { value: edge } = uni.uFront;
  if (!edge.w) return shows(world.get().style, "old");
  const { y: from, z: to } = uni.uOld.value;
  return Boolean(beforeFront(edge, x, y) ? from : to);
};
export const oldWave = (): boolean => uni.uFront.value.w !== 0 && uni.uOld.value.y !== uni.uOld.value.z;
