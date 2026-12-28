import * as THREE from "three";
import type { Node } from "three/webgpu";
import { attribute, float, mx_noise_float, positionGeometry, smoothstep, step, varying, vec3 } from "three/tsl";
import { uni } from "../core/core";
import { Surface } from "../draw/blocks/surface.ts";

const SPOTS = 200,
  LIFT = 0.055,
  FADES = 40;
type F = Node<"float">;
type V2 = Node<"vec2">;
const fadeOf = (broken: string, run: F, spot: V2): F => {
  const constant = Number(broken);
  if (Number.isFinite(constant)) return float(constant) as F;
  if (broken.includes("vRun")) return float(0.55).add(step(0.5, run.mul(7).fract()).mul(0.45)) as unknown as F;
  if (broken.includes("vSpot"))
    return float(0.75).mul(smoothstep(0.5, 0.62, mx_noise_float(spot.mul(8)).mul(0.5).add(0.5))) as unknown as F;
  return float(1) as F;
};
export const trail = (
  scene: THREE.Scene,
  lines: number,
  wide: number,
  every: number,
  name: string,
  broken = "1.0",
  tone = 0x9fb0c2,
) => {
  const at = new Float32Array(lines * SPOTS * 6),
    age = new Float32Array(lines * SPOTS * 2),
    run = new Float32Array(lines * SPOTS * 2),
    gone = new Float32Array(lines),
    index: number[] = [],
    last = Array.from({ length: lines }, () => [NaN, NaN, NaN]),
    ends = new Int32Array(lines),
    g = new THREE.BufferGeometry();
  for (let l = 0; l < lines; l += 1)
    for (let k = 0; k < SPOTS; k += 1) {
      const a = (l * SPOTS + k) * 2,
        b = (l * SPOTS + ((k + 1) % SPOTS)) * 2;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const place = new THREE.BufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage),
    old = new THREE.BufferAttribute(age, 1).setUsage(THREE.DynamicDrawUsage),
    come = new THREE.BufferAttribute(run, 1).setUsage(THREE.DynamicDrawUsage),
    colour = new THREE.Color(tone);
  g.setAttribute("position", place)
    .setAttribute("age", old)
    .setAttribute("run", come)
    .setAttribute(
      "normal",
      new THREE.BufferAttribute(
        new Float32Array(at.length).map((_, k) => (k % 3 === 1 ? 1 : 0)),
        3,
      ),
    )
    .setIndex(index);
  const look = Object.assign(
      new Surface(`trail ${name}`, () => {
        const ageV = varying(attribute<"float">("age", "float")) as unknown as F,
          runV = varying(attribute<"float">("run", "float")) as unknown as F,
          spot = varying(positionGeometry.xz) as unknown as V2,
          alpha = ageV.mul(0.62).mul(fadeOf(broken, runV, spot)) as unknown as F;
        return {
          look: "mark",
          tone: vec3(colour.r, colour.g, colour.b),
          rough: float(0.6),
          hole: alpha,
        };
      }),
      {
        transparent: true,
        depthWrite: false,
        alphaTest: 0.0001,
        polygonOffset: true,
        polygonOffsetFactor: -5,
        polygonOffsetUnits: -10,
      },
    ),
    mesh = new THREE.Mesh(g, look);
  mesh.name = "trail";
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.visible = false;
  mesh.renderOrder = 4;
  scene.add(mesh);
  const put = (line: number, x: number, y: number, z: number, ux: number, uy: number, seen: number): void => {
    const k = ends[line],
      spots = [k, (k + 1) % SPOTS],
      [ox, oy] = last[line];
    gone[line] = gone[line] + (Number.isFinite(ox) ? Math.min(every * 8, Math.hypot(x - ox, y - oy)) : 0);
    for (const spot of spots) {
      const o = (line * SPOTS + spot) * 2;
      at.set(
        [x - (uy * wide) / 2, z + LIFT, -(y + (ux * wide) / 2), x + (uy * wide) / 2, z + LIFT, -(y - (ux * wide) / 2)],
        o * 3,
      );
      age.fill(spot === k ? seen : 0, o, o + 2);
      run.fill(gone[line], o, o + 2);
    }
    for (let q = 2; q <= FADES; q += 1) {
      const o = (line * SPOTS + ((k + q) % SPOTS)) * 2;
      age.fill(Math.min(age[o], (q - 2) / FADES), o, o + 2);
    }
    ends[line] = spots[1];
    last[line] = [x, y, z];
  };
  return {
    draw: (line: number, x: number, y: number, z: number, on: boolean): void => {
      const [ox, oy, oz] = last[line],
        far = Math.hypot(x - ox, y - oy);
      if (far < every) return;
      if (on && far < every * 8) put(line, x, y, z, (x - ox) / far, (y - oy) / far, 1);
      else {
        if (Number.isFinite(ox)) put(line, ox, oy, oz, 0, 0, 0);
        put(line, x, y, z, 0, 0, 0);
      }
      place.needsUpdate = old.needsUpdate = come.needsUpdate = true;
      mesh.visible = true;
    },
    step: (): void => {
      if (mesh.visible && uni.uSeason.value.x < 0.05) {
        age.fill(0);
        old.needsUpdate = true;
        mesh.visible = false;
      }
    },
  };
};
