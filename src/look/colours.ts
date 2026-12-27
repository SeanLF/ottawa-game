import * as THREE from "three";
import { ease } from "../core/ease.ts";
import { shift } from "./colour-vision.ts";

const rows = ["uShiftR", "uShiftG", "uShiftB"].map((name) => ({ name, value: { x: 0, y: 0, z: 0 } }));
const wear = (): void => {
  const m = shift(ease.get().colours);
  rows.forEach(({ value }, r) => {
    Object.assign(value, { x: m[r * 3], y: m[r * 3 + 1], z: m[r * 3 + 2] });
  });
};
export const install = (): void => {
  for (const s of Object.values(THREE.ShaderLib))
    Object.assign(s.uniforms, Object.fromEntries(rows.map(({ name, value }) => [name, { value }])));
  const chunk = THREE.ShaderChunk;
  chunk.colorspace_pars_fragment += "\nuniform vec3 uShiftR; uniform vec3 uShiftG; uniform vec3 uShiftB;";
  chunk.colorspace_fragment = `gl_FragColor.rgb = max(gl_FragColor.rgb + vec3(dot(uShiftR, gl_FragColor.rgb), dot(uShiftG, gl_FragColor.rgb), dot(uShiftB, gl_FragColor.rgb)), vec3(0.0));\n${chunk.colorspace_fragment}`;
  wear();
  ease.on(wear);
};
