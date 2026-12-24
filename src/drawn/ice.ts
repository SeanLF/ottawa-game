import * as THREE from "three";
import { patch } from "../core";
import type { Lantern } from "./lanterns.ts";

const MOST = 128;
export const DYE = "vec3 dye(float k) { return k < 0.5 ? vec3(0.95, 0.10, 0.07) : k < 1.5 ? vec3(1.0, 0.45, 0.04) : k < 2.5 ? vec3(0.10, 0.75, 0.22) : k < 3.5 ? vec3(0.08, 0.32, 1.0) : vec3(0.62, 0.12, 0.85); }";
/** A bucket of coloured ice, hollow, with a light in it: one draw call for all of them. Drawn with the see-through things, after the pools of light, which would otherwise lie over its foot. */
export const ice = (scene: THREE.Scene) => {
  const cup = new THREE.LatheGeometry([[0, 0], [0.082, 0], [0.086, 0.012], [0.1, 0.188], [0.096, 0.2], [0.078, 0.2], [0.072, 0.19], [0.062, 0.06], [0, 0.055]].map(([x, y]) => new THREE.Vector2(x, y)), 14), kinds = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
  cup.setAttribute("kind", kinds);
  const stuff = patch(new THREE.MeshStandardMaterial({ roughness: 0.22, transparent: true }), "icelantern", "attribute vec2 kind; varying vec2 vKind; varying vec3 vCup; varying vec2 vSpot;", "vKind = kind; vCup = position; vSpot = vec2(instanceMatrix[3].x, -instanceMatrix[3].z);", `varying vec2 vKind; varying vec3 vCup; varying vec2 vSpot; ${DYE}`, {
    color_fragment: "if (dreamAt(vSpot) < 0.6) discard; ploughed = 0.6; vec3 tint = dye(vKind.x); float frost = 0.12 + 0.30 * noise2(vCup.xz * 60.0 + vCup.y * 40.0 + vKind.y * 9.0) + 0.3 * smoothstep(0.17, 0.2, vCup.y); diffuseColor.rgb = mix(tint * 0.62 + 0.05, vec3(0.80, 0.87, 0.94), frost);",
    emissivemap_fragment: "float inside = step(length(vCup.xz), 0.0785) * step(0.05, vCup.y), low1 = exp(-9.0 * vCup.y), flick = 0.9 + 0.1 * sin(uT * 7.0 + vKind.y * 40.0) * sin(uT * 3.1 + vKind.y * 17.0); totalEmissiveRadiance = mix(tint, vec3(1.0, 0.72, 0.36), inside * 0.6) * (0.10 + uNight * flick * (0.55 + 1.5 * low1 + 1.6 * inside));",
  }), all = new THREE.InstancedMesh(cup, stuff, MOST), place = new THREE.Matrix4();
  Object.assign(all, { name: "ice lanterns", frustumCulled: false, renderOrder: 2.6, castShadow: false, receiveShadow: true, count: 0, visible: false });
  scene.add(all);
  return (list: readonly (Lantern & { z: number })[], on: boolean): void => {
    all.count = Math.min(MOST, list.length);
    all.visible = on && all.count > 0;
    for (let k = 0; k < all.count; k += 1) { const { x, y, z, up, hue, luck } = list[k], size = up ? 0.92 : 0.95 + 0.3 * luck; all.setMatrixAt(k, place.makeRotationY(luck * 40).scale(new THREE.Vector3(size, size, size)).setPosition(x, z + up * 0.97, -y)); kinds.setXY(k, hue, luck); }
    all.instanceMatrix.needsUpdate = kinds.needsUpdate = true;
  };
};
