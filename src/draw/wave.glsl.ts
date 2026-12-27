import * as THREE from "three";
import wave from "./wave.json";

export const uFront = { value: new THREE.Vector4(0, 0, 0, 0) };
export const waveField = `
#ifndef CITY_FRONT
#define CITY_FRONT
uniform vec4 uFront;
float cityMix(vec2 p, vec3 strengths) {
  if (uFront.w == 0.0) return strengths.x;
  if (strengths.y == strengths.z) return strengths.y;
  return mix(strengths.y, strengths.z, smoothstep(0.0, ${wave.blend.toFixed(1)}, uFront.z - distance(p, uFront.xy)));
}
#endif`;
