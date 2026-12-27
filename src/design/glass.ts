import * as THREE from "three";
import { patch } from "../core/core";
import { sky } from "../buildings/facade.glsl.ts";
import { grouped } from "./panes";

const head = `attribute vec2 pane; varying vec2 vPane;`;
export const glass = (): THREE.MeshStandardMaterial =>
  patch(
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.12, metalness: 0 }),
    "pane",
    head,
    "vPane = pane;",
    `varying vec2 vPane; ${sky}`,
    {
      color_fragment: "diffuseColor.rgb = vec3(0.022, 0.027, 0.03);",
      emissivemap_fragment: `{ vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, alongV = normalize(cross(upV, normal) + vec3(1e-4, 0.0, 0.0)), eyeV = -normalize(vViewPosition);
  vec3 ray = vec3(dot(eyeV, alongV), dot(eyeV, upV), min(dot(eyeV, normal), -0.02)), mirror = reflect(ray, vec3(0.0, 0.0, 1.0)); float one = vPane.x, two = fract(one * 17.0), up = vPane.y;
  mirror.xy += (vec2(two, fract(one * 41.0)) - 0.5) * 0.05; float fres = 0.13 + 0.62 * pow(1.0 - clamp(-ray.z, 0.0, 1.0), 4.0), lit = step(0.52, one), blind = step(0.35, two) * smoothstep(0.0, 0.015, up - 1.0 + 0.55 * fract(one * 7.0));
  vec3 room = mix(vec3(0.030, 0.028, 0.026), vec3(0.115, 0.105, 0.09), smoothstep(0.1, 1.0, up)); room = mix(room, vec3(0.30, 0.285, 0.25), blind);
  room = mix(room, (room * 2.2 + vec3(0.10, 0.085, 0.06)) * vec3(1.25, 0.86, 0.50) * lit * 1.7 + room * 0.03, uNight);
  totalEmissiveRadiance = room * 0.8 * (1.0 - fres) + skyIn(normalize(mirror), one * 97.0) * fres * 0.85; }`,
    },
  );
/** A shop front you look through: only what the sky puts on the pane is drawn, the shop behind it stays visible. */
export const clear = (): THREE.MeshStandardMaterial =>
  patch(
    new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      roughness: 0.08,
      metalness: 0,
      transparent: true,
      depthWrite: false,
    }),
    "clearpane",
    head,
    "vPane = pane;",
    `varying vec2 vPane; ${sky}`,
    {
      color_fragment: "diffuseColor.rgb = vec3(0.02);",
      emissivemap_fragment: `{ vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, alongV = normalize(cross(upV, normal) + vec3(1e-4, 0.0, 0.0)), eyeV = -normalize(vViewPosition);
  vec3 ray = vec3(dot(eyeV, alongV), dot(eyeV, upV), min(dot(eyeV, normal), -0.02)), mirror = reflect(ray, vec3(0.0, 0.0, 1.0)); mirror.xy += (vec2(fract(vPane.x * 17.0), fract(vPane.x * 41.0)) - 0.5) * 0.04;
  diffuseColor.a = 0.10 + 0.62 * pow(1.0 - clamp(-ray.z, 0.0, 1.0), 4.0); totalEmissiveRadiance = skyIn(normalize(mirror), vPane.x * 97.0) * 0.85; }`,
    },
  );
export const glow = (): THREE.MeshStandardMaterial =>
  patch(
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, vertexColors: true }),
    "lampglass",
    "",
    "",
    "",
    {
      emissivemap_fragment: "totalEmissiveRadiance = diffuseColor.rgb * (0.08 + 1.5 * uNight);",
    },
  );
export const panes = (mesh: THREE.Mesh): void => {
  const at = mesh.geometry.attributes.position,
    index = mesh.geometry.index?.array ?? Uint32Array.from({ length: at.count }, (_, k) => k),
    v = new THREE.Vector3(),
    spots = new Float32Array(at.count * 3);
  for (let k = 0; k < at.count; k += 1)
    v.fromBufferAttribute(at, k)
      .applyMatrix4(mesh.matrixWorld)
      .toArray(spots, k * 3);
  mesh.geometry.setAttribute("pane", new THREE.BufferAttribute(grouped(spots, index), 2));
};
