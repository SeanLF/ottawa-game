import * as THREE from "three";
import type { Hearth } from "./hearths";

const MOST = 4;
/** The nearest lamps and fires: x, up, -y and how strong; all zero by day, so the shader leaves at once. */
export const lamps = { value: Array.from({ length: MOST }, () => new THREE.Vector4()) };
export const LAMPS = `uniform vec4 uLamps[${MOST}];
vec3 lampsOn(vec3 n, vec3 v) { vec3 sum = vec3(0.0); for (int k = 0; k < ${MOST}; k++) { if (uLamps[k].w <= 0.0) break; vec3 d = (viewMatrix * vec4(uLamps[k].xyz, 1.0)).xyz + v; float q = dot(d, d); sum += uLamps[k].w * (0.35 + 0.65 * max(0.0, dot(n, d) / sqrt(q + 0.0001))) / (1.0 + 0.4 * q) * (1.0 - smoothstep(16.0, 64.0, q)); } return sum * vec3(1.0, 0.66, 0.36); }`;
export const LIT = "totalEmissiveRadiance += diffuseColor.rgb * lampsOn(normal, vViewPosition);";
/** `all` comes with the nearest first. A fire lights as a lamp does, but less evenly. */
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
