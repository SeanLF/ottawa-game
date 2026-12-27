import * as THREE from "three";
import { patch } from "../core/core";
import { AGAIN, packed } from "../packed/packed";
import told from "./coursed.json" with { type: "json" };

const LEVEL = 128,
  FULL = 255,
  plain = (rgb: [number, number, number]): THREE.Texture => {
    const t = new THREE.DataTexture(new Uint8Array([...rgb, FULL]), 1, 1);
    t.needsUpdate = true;
    return t;
  };
const mean = Math.round(told.bright * FULL),
  uWall = { value: plain([mean, mean, mean]) },
  uWallForm = { value: plain([LEVEL, LEVEL, FULL]) };
let asked = false;
const fetched = async (): Promise<void> => {
  if (asked) return;
  asked = true;
  [uWall.value, uWallForm.value] = await Promise.all([
    packed("stone-wall-color", true, AGAIN),
    packed("stone-wall-form", false, AGAIN),
  ]);
};
export const coursed = (): THREE.MeshStandardMaterial => {
  fetched().catch((e) => {
    console.warn("no wall picture", String(e));
  });
  return patch(
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85, vertexColors: true }),
    "coursed",
    "varying vec2 vLaid; varying vec3 vAlongW; varying vec3 vUpW;",
    `
{ vec3 outW = normalize(mat3(modelMatrix) * normal), alongW = abs(outW.y) > 0.999 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(outW.z, 0.0, -outW.x)), upW = cross(outW, alongW), atW = (modelMatrix * vec4(position, 1.0)).xyz;
  vLaid = vec2(dot(atW, alongW), dot(atW, upW)) / ${told.wide.toFixed(4)}; vAlongW = mat3(viewMatrix) * alongW; vUpW = mat3(viewMatrix) * upW; }`,
    "varying vec2 vLaid; varying vec3 vAlongW; varying vec3 vUpW; uniform sampler2D uWall; uniform sampler2D uWallForm;",
    {
      color_fragment: "diffuseColor.rgb *= texture2D(uWall, vLaid).rgb;",
      normal_fragment_maps:
        "vec2 leanW = texture2D(uWallForm, vLaid).xy * 2.0 - 1.0; normal = normalize(normal + leanW.x * vAlongW + leanW.y * vUpW);",
    },
    { uWall, uWallForm },
  );
};
export const fileOf = (file: string, level: string): string =>
  `${level === "far" ? file : ((told.models as Record<string, string>)[file] ?? file)}-${level}`;
