import * as THREE from "three";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";
import { STRIDE, shallows } from "./shallows.ts";
import type { Run } from "./shore-edges.ts";

export const RIVER = 0,
  CANAL = 1;
const material = named("water", new THREE.MeshStandardMaterial({ roughness: 0.06, color: 0xffffff }));

export const surface = (pond: Float32Array, faces: Float32Array, runs: Run[]): THREE.Mesh => {
  const [rows, index] = shallows(pond, faces, runs);
  const n = rows.length / STRIDE,
    at = new Float32Array(n * 3),
    up = new Float32Array(n * 3),
    rest = new Float32Array(n * 4),
    bank = new Float32Array(n * 4);
  for (let k = 0; k < n; k += 1) {
    const [x, y, z, far, sort, turn, left, right, wall] = rows.subarray(k * STRIDE, k * STRIDE + STRIDE);
    at.set([x, z, -y], k * 3);
    up[k * 3 + 1] = 1;
    rest.set([far, sort, Math.cos(turn), Math.sin(turn)], k * 4);
    bank.set([left, right, wall, z], k * 4);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [
    ["position", at, 3],
    ["normal", up, 3],
    ["rest", rest, 4],
    ["bank", bank, 4],
  ] as const)
    g.setAttribute(name, new THREE.BufferAttribute(list, size));
  g.setIndex(Array.from(index));
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
};
