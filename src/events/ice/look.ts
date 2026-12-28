import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { attribute, float, mix, smoothstep, vec3 } from "three/tsl";
import { patch } from "../../core/core";
import { now } from "../../draw/blocks/now.ts";
import { LAMPS, lampAt, SLOW } from "./lamps.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
export const ice = () => {
  const deep = attribute<"float">("_deep", "float"),
    milk = smoothstep(0.12, 0.85, deep) as unknown as F,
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
  m.colorNode = mix(vec3(0.38, 0.65, 0.78), vec3(0.82, 0.9, 0.94), milk) as unknown as V3;
  m.roughnessNode = mix(float(0.06), float(0.5), milk) as unknown as F;
  m.opacityNode = mix(float(0.62), float(0.95), milk) as unknown as F;
  m.emissiveNode = vec3(0.45, 0.66, 0.86)
    .mul(now.night.mul(0.85).add(0.05))
    .add(lampAt(now.time.mul(SLOW).add(deep.mul(2))).mul(now.night.mul(0.12))) as unknown as V3;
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
  patch(
    new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -8,
    }),
    "ice on snow",
    "varying float vUpS; varying float vSideS; varying float vFromS;",
    "transformed.xz *= 1.02; transformed.y *= 1.01; vUpS = position.y; vSideS = position.x; vFromS = hash2(floor(instanceMatrix[3].xz * 3.0));",
    `varying float vUpS; varying float vSideS; varying float vFromS;\n${LAMPS}`,
    {
      color_fragment: `diffuseColor.rgb = mix(lampI(uT * ${SLOW} + vFromS * 6.0), lampI(uT * ${SLOW} + vFromS * 6.0 + 1.0), smoothstep(-0.6, 0.6, vSideS) * 0.75) * uNight * (0.07 + 0.38 * exp(-7.0 * (0.46 - vUpS)));`,
    },
  );
