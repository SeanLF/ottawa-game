import * as THREE from "three";

export const uOld = { value: { x: 0, y: 0, z: 0, w: 0 } };
export { past } from "../core/past";
export const install = (): void => {
  for (const s of [THREE.ShaderLib.standard, THREE.ShaderLib.physical, THREE.ShaderLib.lambert])
    Object.assign(s.uniforms, { uOld });
  THREE.ShaderChunk.common +=
    "\nuniform vec4 uOld;\n/* An oil lamp or a gas flame behind a window, in place of the light of today. */ vec3 flameLit(vec3 c) { return mix(c, c * vec3(0.66, 0.44, 0.24), uOld.x * uNight); }";
};
