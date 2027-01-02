import * as THREE from "three";
import type { Hearth } from "./fire-sources.ts";

const MOST = 4;
export const lamps = { value: Array.from({ length: MOST }, () => new THREE.Vector4(0, 0, 0, 0)) };
export const kindle = (all: Hearth[], night: number, now: number): void => {
  let k = 0;
  if (night > 0.03)
    for (const h of all) {
      if (k === MOST) break;
      if (h.heat === "lamp") lamps.value[k++].set(h.x, h.y, h.z, h.size * night * 1.7);
      else if (h.heat === "fire")
        lamps.value[k++].set(
          h.x,
          h.y + 0.35 * h.size,
          h.z,
          h.size * night * (1.5 + 0.25 * Math.sin(now * 9 + h.x) * Math.sin(now * 5.3 + h.z)),
        );
    }
  for (; k < MOST; k += 1) lamps.value[k].w = 0;
};
