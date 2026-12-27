import * as THREE from "three";
import { patch } from "../core/core";
import { aloft, pulled } from "../planes/look";
import { both, joined, leaf, PART, tube, wing } from "../planes/shapes";

/** Our own drawing of a small trainer with two seats side by side, after photographs and its size on the page of the air force: 9.75 m long, 11.13 m wide, the tail wing on top of the fin. Ahead is x, up is y. */
export const TAIL = 4.85;
export const tutor = (): THREE.BufferGeometry =>
  joined([
    tube(
      [
        [4.9, -0.12, 0.02, 0.02],
        [4.72, -0.11, 0.2, 0.2],
        [4.1, -0.04, 0.42, 0.45],
        [3.2, 0.06, 0.6, 0.68],
        [2.2, 0.11, 0.68, 0.79],
        [0.6, 0.1, 0.68, 0.8],
        [-1, 0.09, 0.61, 0.66],
        [-2.8, 0.08, 0.46, 0.45],
        [-4.3, 0.08, 0.33, 0.32],
        [-4.75, 0.08, 0.27, 0.26],
        [-4.6, 0.08, 0.02, 0.02],
      ],
      PART.hull,
    ),
    tube(
      [
        [0.55, 0.72, 0.36, 0.5],
        [-0.4, 0.62, 0.3, 0.34],
        [-2.2, 0.45, 0.16, 0.16],
        [-3, 0.4, 0.02, 0.02],
      ],
      PART.hull,
    ),
    tube(
      [
        [3.15, 0.5, 0.02, 0.2],
        [2.7, 0.68, 0.24, 0.5],
        [1.9, 0.78, 0.4, 0.62],
        [1.1, 0.78, 0.4, 0.6],
        [0.5, 0.74, 0.33, 0.48],
        [0.2, 0.7, 0.02, 0.1],
      ],
      PART.metal,
    ),
    ...both((s) =>
      tube(
        [
          [1.42, -0.06, 0.02, 0.02, s * 0.86],
          [1.4, -0.06, 0.33, 0.2, s * 0.86],
          [0.9, -0.05, 0.4, 0.29, s * 0.82],
          [-0.4, -0.02, 0.38, 0.28, s * 0.72],
          [-1.9, 0.02, 0.05, 0.05, s * 0.5],
        ],
        PART.hull,
      ),
    ),
    ...both((s) => wing([1.05, -0.22, s * 0.5], 2.55, [0.5, -0.1, s * 5.56], 1.3, 0.15, PART.wing)),
    wing([-2.5, 0.3, 0], 2.1, [-4.2, 1.92, 0], 1.05, 0.09, PART.coat, true),
    ...both((s) => wing([-4.05, 1.95, 0], 1.05, [-4.45, 1.95, s * 1.9], 0.62, 0.07, PART.wing)),
    ...both((s) =>
      tube(
        [
          [1.3, -0.78, 0.02, 0.02, s * 0.4],
          [0.9, -0.78, 0.15, 0.15, s * 0.4],
          [-0.7, -0.78, 0.15, 0.15, s * 0.4],
          [-1.2, -0.78, 0.02, 0.02, s * 0.4],
        ],
        PART.tail,
      ),
    ),
    ...both((s) => leaf(-4.02, 1.2, s * 0.09, 0.62, false)),
  ]);
/** White above, red below, and a blue band between them. */
export const livery = (): THREE.MeshStandardMaterial =>
  aloft(
    patch(
      new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.05, side: THREE.DoubleSide }),
      "snowbird",
      `attribute float part; varying vec3 vIn; varying float vPart; varying float vOver; ${pulled}`,
      "vIn = position; vPart = part; vOver = normal.y;",
      "varying vec3 vIn; varying float vPart; varying float vOver;",
      {
        color_fragment: `vec3 white = vec3(0.88), red = vec3(0.62, 0.022, 0.03), blue = vec3(0.02, 0.05, 0.19); float w = max(fwidth(vIn.y), 0.001), line = 0.16 - 0.03 * vIn.x, over = smoothstep(-0.05, 0.05, gl_FrontFacing ? vOver : -vOver);
vec3 hull = mix(mix(red, blue, smoothstep(line - 0.2 - w, line - 0.2 + w, vIn.y)), white, smoothstep(line - w, line + w, vIn.y));
float side1 = abs(vIn.z), edge = 0.8 - 0.14 * side1; vec3 below = mix(red, white, smoothstep(1.2, 1.3, side1) * smoothstep(edge - 0.52, edge - 0.44, vIn.x) + smoothstep(5.0, 5.1, side1));
diffuseColor.rgb = vPart < 0.5 ? hull : vPart < 1.5 ? white : vPart < 2.5 ? vec3(0.02, 0.028, 0.035) : vPart > 4.5 && vPart < 5.5 ? mix(min(below, vec3(0.88)), white, over) : vPart > 7.5 ? mix(white, red, step(0.75, abs(vIn.x - 0.05))) : red;`,
      },
    ),
  );
