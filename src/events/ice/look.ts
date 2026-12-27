import * as THREE from "three";
import { patch } from "../../core/core";
import { sky } from "../../buildings/facade.glsl.ts";
import { LAMPS, SLOW } from "./lamps.ts";

/** Clear ice: what is behind it shows through thin parts, thick ones are milky inside; bubbles lie below the skin and move against it as one walks by. Seen from the side every edge is bright. At night the lamps shine up through it. */
export const ice = () =>
  patch(
    new THREE.MeshStandardMaterial({
      roughness: 0.07,
      metalness: 0,
      transparent: true,
      depthWrite: false,
      depthFunc: THREE.LessEqualDepth,
      envMapIntensity: 1.6,
    }),
    "carved ice",
    "attribute float _deep; varying float vDeep; varying vec3 vCut; varying vec3 vLine; varying vec3 vOut; varying float vFrom;",
    `vDeep = _deep; vCut = position; vFrom = hash2(floor(batchingMatrix[3].xz * 3.0));
vLine = (batchingMatrix * vec4(position, 1.0)).xyz - cameraPosition; vOut = mat3(batchingMatrix) * normal;`,
    `varying float vDeep; varying vec3 vCut; varying vec3 vLine; varying vec3 vOut; varying float vFrom;
${sky}
${LAMPS}
float cloudI(vec3 p) { return noise2(p.xy * 2.3 + p.z * 1.7) * 0.6 + noise2(p.zy * 4.6 + p.x * 3.4) * 0.4; }
float bubbleI(vec3 p, float each, float px) { vec3 c = floor(p / each), f = p / each - c - 0.5; float h = hash2(c.xy + c.z * 17.3), r = 0.07 + 0.16 * hash2(c.zx + c.y * 5.1); vec3 o = (vec3(hash2(c.yz + 1.7 + c.x), hash2(c.zx + 4.3 + c.y), h) - 0.5) * 0.5; float d = length(f - o); return step(0.62, h) * smoothstep(r, r * 0.55, d) * (0.35 + 0.65 * smoothstep(r * 0.3, r * 0.9, d)) * (1.0 - smoothstep(0.25, 0.8, px / each)); }`,
    {
      color_fragment: `vec3 inI = normalize(vLine), outI = normalize(vOut); float sideI = clamp(-dot(inI, outI), 0.0, 1.0), rimI = pow(1.0 - sideI, 3.0), px = length(fwidth(vCut)), thickI = vDeep * 0.7;
vec3 bentI = refract(inI, outI, 0.76), throughI = vec3(bentI.x, bentI.y, bentI.z); float cloud = cloudI(vCut * 1.6 + bentI * 0.12), milk = smoothstep(0.16, 0.75, vDeep) * smoothstep(0.30, 0.75, cloud) * 0.8 + 0.08 * vDeep;
float bubbles = 0.0; if (px < 0.045) for (int k = 0; k < 2; k++) { float d = 0.03 + 0.08 * float(k); if (d < thickI) bubbles += bubbleI(vCut + bentI * d, 0.05 + 0.03 * float(k), px) * (1.0 - 0.3 * float(k)); }
vec3 behindI = skyIn(normalize(vec3(throughI.x, abs(throughI.y) * 0.8 + 0.06, throughI.z)), vFrom * 31.0), tintI = exp(-thickI * vec3(1.9, 0.62, 0.38));
float frost = outI.y < 0.72 ? 0.0 : smoothstep(0.72, 0.95, outI.y) * smoothstep(0.38, 0.62, noise2(vCut.xz * 7.0) * 0.6 + noise2(vCut.xz * 31.0) * 0.4) * 0.8;
diffuseColor.rgb = mix(vec3(0.05, 0.075, 0.09), vec3(0.72, 0.82, 0.88), clamp(milk + bubbles * 0.5 + frost, 0.0, 1.0));`,
      roughnessmap_fragment: "roughnessFactor = mix(0.07, 0.7, frost);",
      emissivemap_fragment: `float clearI = 1.0 - clamp(milk + frost, 0.0, 1.0); totalEmissiveRadiance += behindI * tintI * clearI * 0.52 + vec3(0.62, 0.82, 0.92) * (rimI * 0.7 + 0.16 * (1.0 - vDeep) * (1.0 - vDeep)) * mix(1.0, 0.04, uNight) + vec3(0.8, 0.9, 1.0) * bubbles * mix(0.22, 0.02, uNight);
if (uNight > 0.02) { vec3 lamp1 = lampI(uT * ${SLOW} + vFrom * 6.0), lamp2 = lampI(uT * ${SLOW} + vFrom * 6.0 + 1.0); float up = max(0.0, vCut.y), side2 = smoothstep(-0.9, 0.9, vCut.x + 0.4 * sin(vCut.y * 1.7)); vec3 lampS = mix(lamp1, lamp2, side2 * 0.75);
totalEmissiveRadiance += lampS * uNight * (exp(-1.1 * up) * 0.95 + 0.30) * (0.14 + 0.8 * milk + 0.75 * (1.0 - vDeep) * (1.0 - vDeep) + 1.1 * rimI + 0.9 * bubbles + 0.3 * max(0.0, -outI.y)) + vec3(0.9, 0.95, 1.0) * uNight * rimI * 0.10; }`,
      opaque_fragment: "gl_FragColor.a = clamp(0.60 + 0.36 * vDeep + 0.5 * rimI + frost + 0.3 * bubbles, 0.0, 1.0);",
    },
  );
/** Drawn first and invisible: only the front of the ice shows, however its triangles are ordered. */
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
/** The coloured light on the block of snow below a carving: the block once more, a little larger, that only adds light. */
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
