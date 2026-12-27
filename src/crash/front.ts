import * as THREE from "three";
import { patch } from "../core/core";
import { sky } from "../buildings/facade.glsl.ts";
import type { Broken } from "./panes.ts";
import { shatters } from "./panes.glsl.ts";
import { windows } from "./rule.ts";

const NIGHT = "mix(1.0, 0.12, uNight)";
/** What is left of the glass before the shops that have a room: cracks, or the teeth round a hole. It writes depth, because the room is drawn into the picture afterwards, behind whatever stands there. */
const skin = () =>
  patch(
    new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.15, metalness: 0 }),
    "brokenfront",
    "attribute vec4 hits; attribute vec2 half2; varying vec4 vHits; varying vec2 vHalf; varying vec2 vOn;",
    "vHits = hits; vHalf = half2; vOn = position.xy * 2.0 * half2;",
    `varying vec4 vHits; varying vec2 vHalf; varying vec2 vOn; ${shatters} ${sky}`,
    {
      color_fragment:
        "vec3 burst = crackedP(vOn, vHalf, vec4(vHits.xyz, 0.0), vHits.w); bool open1 = vHits.z > 1.5; if (open1 ? burst.x > 0.5 : burst.y < 0.3) discard; diffuseColor.rgb = vec3(0.03, 0.045, 0.045);",
      emissivemap_fragment: `{ vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, alongV = normalize(cross(upV, normal) + vec3(1e-4, 0.0, 0.0)), eyeV = -normalize(vViewPosition), ray = vec3(dot(eyeV, alongV), dot(eyeV, upV), min(dot(eyeV, normal), -0.02)), mirror = reflect(ray, vec3(0.0, 0.0, 1.0)); mirror.xy += vec2(1.0, 0.7) * burst.z * 0.5;
  totalEmissiveRadiance = burst.y * vec3(0.50, 0.56, 0.57) * ${NIGHT} + (open1 ? vec3(0.05, 0.075, 0.075) * ${NIGHT} + skyIn(normalize(mirror), vHits.w * 97.0) * 0.35 : vec3(0.0)); }`,
    },
  );
/** One draw call for all of them, and none while nothing is broken. */
export const fronts = (scene: THREE.Scene) => {
  const g = new THREE.PlaneGeometry(1, 1),
    hits = new THREE.InstancedBufferAttribute(new Float32Array(windows.most * 4), 4),
    half = new THREE.InstancedBufferAttribute(new Float32Array(windows.most * 2), 2),
    mesh = new THREE.InstancedMesh(g.setAttribute("hits", hits).setAttribute("half2", half), skin(), windows.most),
    place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    size = new THREE.Vector3(),
    UP = new THREE.Vector3(0, 1, 0);
  Object.assign(mesh, { frustumCulled: false, visible: false, count: 0, name: "broken fronts" });
  scene.add(mesh);
  return {
    mesh,
    shows: (all: readonly Broken[]): void => {
      all.forEach(({ x, y, z, ax, ay, wide, high, u, v, open, salt }, k) => {
        mesh.setMatrixAt(
          k,
          place.compose(
            at.set(x, z, -y),
            turn.setFromAxisAngle(UP, Math.atan2(ay, ax)),
            size.set(wide * 2, high * 2, 1),
          ),
        );
        hits.setXYZW(k, u, v, open ? 2 : 1, salt);
        half.setXY(k, wide, high);
      });
      mesh.count = all.length;
      mesh.visible = all.length > 0;
      mesh.instanceMatrix.needsUpdate = hits.needsUpdate = half.needsUpdate = true;
    },
  };
};
