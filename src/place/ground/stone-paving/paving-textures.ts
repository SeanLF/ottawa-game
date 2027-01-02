import * as THREE from "three";
import { MOST, zonesIn } from "./paving-patterns.ts";

export const pavingOf = (x0: number, y0: number, n: number, step: number) => {
  const { over, side } = zonesIn(x0, y0, n, step);
  return {
    side: { side: [side, MOST] as [Float32Array, number] },
    uniforms: { uOver: { value: new THREE.Vector4(...Array.from({ length: MOST }, (_, k) => over[k] ?? -1)) } },
  };
};
