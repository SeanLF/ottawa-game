import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { patch } from "../../core/core";
import { toned } from "../../melee/shapes.ts";
import { soft } from "../../rides/parts.ts";
import { type Gift, sizeAt } from "./drops.ts";

export interface Tin {
  x: number;
  y: number;
  z: number;
  since: number;
  gift: Gift | "supplies";
  turn: number;
}
const MOST = 12,
  GREEN = 0x1d7a4a,
  WHITE = 0xf4f4ee,
  OLIVE = 0x4d5236,
  DARK = 0x33372a,
  BRASS = 0xb08a3c,
  RING = 0.42;
const box = (
  x: number,
  y: number,
  z: number,
  [ax, ay, az]: readonly [number, number, number],
  tone: number,
  r = 0.008,
): THREE.BufferGeometry => {
  const g = soft(x, y, z, r).translate(ax, ay, az);
  return toned(g.index ? g.toNonIndexed() : g, tone);
};
/** A first-aid tin: green with a white cross on the lid and on the front. */
const aid = (): THREE.BufferGeometry =>
  mergeGeometries([
    box(0.34, 0.15, 0.24, [0, 0.075, 0], GREEN, 0.02),
    box(0.15, 0.006, 0.05, [0, 0.151, 0], WHITE, 0.002),
    box(0.05, 0.006, 0.15, [0, 0.151, 0], WHITE, 0.002),
    box(0.1, 0.034, 0.006, [0, 0.075, 0.121], WHITE, 0.002),
    box(0.034, 0.1, 0.006, [0, 0.075, 0.121], WHITE, 0.002),
  ]);
/** A steel box for rounds, open, with the brass in it to be seen. */
const rounds = (): THREE.BufferGeometry =>
  mergeGeometries([
    box(0.32, 0.18, 0.17, [0, 0.09, 0], OLIVE, 0.012),
    box(0.33, 0.02, 0.18, [0, 0.185, -0.012], DARK, 0.006),
    box(0.34, 0.18, 0.014, [0, 0.265, -0.1], OLIVE, 0.005),
    ...Array.from({ length: 10 }, (_, k) => {
      const g = new THREE.CylinderGeometry(0.011, 0.011, 0.07, 8)
        .translate(((k % 5) - 2) * 0.055, 0.215, k < 5 ? -0.03 : 0.035)
        .toNonIndexed();
      return toned(g, BRASS);
    }),
  ]);
const crate = (): THREE.BufferGeometry =>
  mergeGeometries([
    box(0.62, 0.28, 0.38, [0, 0.14, 0], OLIVE, 0.025),
    box(0.65, 0.06, 0.41, [0, 0.28, 0], GREEN, 0.015),
    box(0.065, 0.06, 0.014, [0, 0.23, 0.2], BRASS),
    box(0.16, 0.013, 0.048, [0, 0.316, 0], WHITE),
    box(0.048, 0.013, 0.16, [0, 0.316, 0], WHITE),
  ]);
/** What some of them leave on the ground: two boxes and a ring each stands in, one draw call for each visible kind and one for the rings and none while there is nothing. */
export const tins = (scene: THREE.Scene, stays: number) => {
  const paint = patch(
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }),
      "zombie-tin",
      "",
      "",
      "",
      { color_fragment: "ploughed = 1.0;" },
    ),
    light = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      toneMapped: false,
    });
  const many = (g: THREE.BufferGeometry, m: THREE.Material, name: string) => {
    const mesh = new THREE.InstancedMesh(g, m, MOST);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    Object.assign(mesh, { name, frustumCulled: false, count: 0, visible: false });
    scene.add(mesh);
    return mesh;
  };
  const boxes = {
      heart: many(aid(), paint, "zombie-aid"),
      rounds: many(rounds(), paint, "zombie-rounds"),
      supplies: many(crate(), paint, "zombie-supplies"),
    },
    rings = many(new THREE.RingGeometry(RING - 0.035, RING, 40).rotateX(-Math.PI / 2), light, "zombie-ring"),
    all = [...Object.values(boxes), rings];
  const m = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    size = new THREE.Vector3();
  return {
    all,
    most: MOST,
    show: (now: readonly Tin[], t: number): void => {
      for (const mesh of all) mesh.count = 0;
      for (const { x, y, z, since, gift, turn: way } of now.slice(-MOST)) {
        m.compose(at.set(x, z + 0.01, -y), turn.setFromAxisAngle(up, way), size.setScalar(sizeAt(t - since, stays)));
        for (const mesh of [boxes[gift], rings]) {
          mesh.setMatrixAt(mesh.count, mesh === rings ? m.setPosition(x, z + 0.03, -y) : m);
          mesh.count += 1;
        }
      }
      for (const mesh of all) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    stow: (): void => {
      for (const mesh of all) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.dispose();
      }
      paint.dispose();
      light.dispose();
    },
  };
};
