import * as THREE from "three";
import { type Ground, lay } from "../player/disc";
import { pointer, ringSkin } from "./ring.ts";

export interface Hit {
  x: number;
  y: number;
  z: number;
  kind: "ground" | "wall" | "roof";
  normal: [number, number, number];
  far: number;
}
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const FINE = 20,
  WIDE = 1.3;
export const cursor = (scene: THREE.Scene, camera: THREE.Camera, ground: Ground, marks = false) => {
  const state = pointer(),
    group = new THREE.Group(),
    sheet = new THREE.PlaneGeometry(2, 2, FINE, FINE),
    spots = sheet.attributes.position as THREE.BufferAttribute,
    uv = sheet.attributes.uv;
  spots.setUsage(THREE.DynamicDrawUsage);
  for (const [ghost, depthTest] of [
    [0.3, false],
    [1, true],
  ] as const) {
    const m = new THREE.Mesh(sheet, ringSkin(state, { wide: WIDE, ghost, marks, depthTest }));
    m.renderOrder = 6 + ghost;
    group.add(m);
  }
  group.visible = false;
  scene.add(group);
  const goal = new THREE.Vector3(),
    at = new THREE.Vector3(),
    aim = new THREE.Vector3(),
    out = new THREE.Vector3(0, 1, 0),
    way = new THREE.Vector3(),
    side = new THREE.Vector3(),
    eye = new THREE.Vector3(),
    spot = new THREE.Vector3(),
    flat = new Float32Array(spots.count * 3);
  let size = 1,
    fresh = true;
  return {
    own: group,
    press: () => {
      if (!calm.matches) state.pulse.value = 0;
    },
    show: (dt: number, target: Hit | null, strength = 1) => {
      state.pulse.value = Math.min(1, state.pulse.value + dt * 2.4);
      state.fade.value += ((target ? strength : 0) - state.fade.value) * Math.min(1, dt * 14);
      group.visible = state.fade.value > 0.01;
      if (!target) {
        fresh ||= !group.visible;
        return;
      }
      const wall = target.kind === "wall",
        quick = fresh ? 1 : 1 - Math.exp(-dt * 30);
      goal.set(target.x, target.z, -target.y);
      const far = eye.copy(camera.position).sub(goal).length();
      eye.divideScalar(far);
      at.lerp(goal, at.distanceTo(goal) < far * 0.6 ? quick : 1);
      aim.set(...target.normal);
      if (aim.dot(out) < 0.2) out.copy(aim);
      else out.lerp(aim, quick).normalize();
      size +=
        (THREE.MathUtils.clamp(far * (wall ? 0.08 : 0.07) * (marks ? 0.45 : 1), marks ? 0.2 : 0.45, 16) - size) * quick;
      if (wall) way.set(0, 1, 0);
      else way.copy(eye).negate();
      way.addScaledVector(out, -way.dot(out)).normalize();
      side.crossVectors(way, out).normalize();
      const off = 0.03 + far * 0.0012,
        laid = target.kind === "ground";
      for (let k = 0; k < spots.count; k += 1) {
        spot
          .copy(at)
          .addScaledVector(side, (uv.getX(k) * 2 - 1) * WIDE * size)
          .addScaledVector(way, (uv.getY(k) * 2 - 1) * WIDE * size);
        flat.set([spot.x, -spot.z, spot.y], k * 3);
      }
      const bent = laid ? lay(ground, flat, FINE + 1, WIDE * size) : null;
      for (let k = 0; k < spots.count; k += 1)
        spots.setXYZ(
          k,
          flat[k * 3] + out.x * off,
          flat[k * 3 + 2] + out.y * off + (bent?.[k] ?? 0),
          -flat[k * 3 + 1] + out.z * off,
        );
      spots.needsUpdate = true;
      sheet.computeBoundingSphere();
      state.frame.value += ((wall ? 1 : 0) - state.frame.value) * (fresh ? 1 : Math.min(1, dt * 18));
      fresh = false;
    },
  };
};
