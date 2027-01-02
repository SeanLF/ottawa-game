import {
  attribute,
  exp,
  float,
  hash,
  instanceIndex,
  mix,
  normalGeometry,
  normalView,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  varying,
  vec3,
} from "three/tsl";
import * as THREE from "three/webgpu";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { Surface } from "../../../base/drawing/shader-nodes/surface-material.ts";
import { lampAt, SLOW } from "./lamp-colours.ts";

export const ice = () => {
  const deep = attribute<"float">("_deep", "float"),
    milk = smoothstep(0.12, 0.85, deep),
    m = new THREE.MeshPhysicalNodeMaterial({
      roughness: 0.07,
      metalness: 0,
      transparent: true,
      depthWrite: false,
      depthFunc: THREE.LessEqualDepth,
      envMapIntensity: 1.6,
      transmission: 0.82,
      thickness: 0.32,
      ior: 1.31,
      attenuationColor: new THREE.Color(0.56, 0.78, 0.93),
      attenuationDistance: 0.35,
      clearcoat: 0.6,
      clearcoatRoughness: 0.1,
    });
  m.name = "carved ice";
  m.colorNode = mix(vec3(0.38, 0.65, 0.78), vec3(0.82, 0.9, 0.94), milk);
  m.roughnessNode = mix(float(0.06), float(0.5), milk);
  m.opacityNode = mix(float(0.62), float(0.95), milk);
  const rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2.5),
    low = exp(positionGeometry.y.max(0).mul(-1.1)),
    clear = mix(float(0.35), float(1), milk);
  m.emissiveNode = vec3(0.5, 0.7, 0.9)
    .mul(rim.mul(0.3).add(milk.mul(0.05)).add(0.015))
    .add(lampAt(now.time.mul(SLOW).add(deep.mul(0.4))).mul(low.mul(clear).mul(0.42).add(rim.mul(0.12))))
    .mul(now.night);
  return m;
};
export const front = () =>
  Object.assign(
    new THREE.MeshBasicMaterial({
      colorWrite: false,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 4,
    }),
    { name: "front of the ice" },
  );
export const shine = () =>
  Object.assign(
    new Surface("ice on snow", () => {
      const up = varying(positionGeometry.y),
        seed = varying(hash(instanceIndex).mul(6)),
        glow = lampAt(now.time.mul(SLOW).add(seed))
          .mul(now.night)
          .mul(float(0.02).add(exp(float(-7).mul(float(0.46).sub(up))).mul(0.16)));
      return {
        look: "mark",
        unlit: true,
        pixel: glow,
        shape: () => ({
          at: vec3(positionGeometry.x.mul(1.02), positionGeometry.y.mul(1.01), positionGeometry.z.mul(1.02)),
          up: normalGeometry,
        }),
      };
    }),
    {
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -8,
    },
  );
