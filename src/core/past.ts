import { shows } from "../cities/city";
import { me, uni } from "./core";
import { beforeFront } from "../draw/wave";
import { world } from "./world";

export const past = (x: number = me.x, y: number = me.y): boolean => {
  const { value: edge } = uni.uFront;
  if (!edge.w) return shows(world.get().style, "old");
  const { y: from, z: to } = uni.uOld.value;
  return Boolean(beforeFront(edge, x, y) ? from : to);
};
export const oldWave = (): boolean => uni.uFront.value.w !== 0 && uni.uOld.value.y !== uni.uOld.value.z;
