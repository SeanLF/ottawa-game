import * as THREE from "three";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import rules from "./searchlights.json" with { type: "json" };

export interface Lit {
  x: number;
  y: number;
  z: number;
  phase: number;
}
export const closest = <T extends Lit>(all: readonly T[], x: number, z: number, most: number): T[] =>
  all.length <= most
    ? [...all]
    : [...all].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, most);
export const facing = (time: number, phase: number): [x: number, z: number] => {
  const a = time * rules.beam.pace + phase;
  return [Math.cos(a), Math.sin(a)];
};
const strength = (): number => 0.04 + 0.96 * now.night.value;
export const sweeping = (scene: THREE.Object3D, most: number) => {
  const { reach, angle, soft, power, falls } = rules.beam,
    spots = Array.from({ length: most }, () => {
      const spot = new THREE.SpotLight(rules.amber, 0, reach, angle, soft, 1);
      spot.visible = false;
      scene.add(spot);
      return spot;
    });
  return (all: readonly Lit[], x: number, z: number): void => {
    const near = closest(all, x, z, most);
    spots.forEach((spot, k) => {
      const one = near[k];
      spot.visible = one !== undefined;
      if (!one) return;
      const [dx, dz] = facing(now.time.value, one.phase);
      spot.position.set(one.x, one.y, one.z);
      spot.target.position.set(one.x + dx, one.y - falls, one.z + dz);
      spot.target.updateMatrixWorld();
      spot.intensity = power * strength();
    });
  };
};
export const bursting = (scene: THREE.Object3D, most: number) => {
  const { reach, power, red, blue } = rules.burst,
    tones = [new THREE.Color(red), new THREE.Color(blue)],
    lamps = Array.from({ length: most }, () => {
      const lamp = new THREE.PointLight(red, 0, reach, 1.2);
      lamp.visible = false;
      scene.add(lamp);
      return lamp;
    });
  return (all: readonly (Lit & { blue: boolean })[], x: number, z: number): void => {
    const near = closest(all, x, z, most);
    lamps.forEach((lamp, k) => {
      const one = near[k];
      lamp.visible = one !== undefined;
      if (!one) return;
      lamp.position.set(one.x, one.y + 0.25, one.z);
      lamp.color.copy(tones[Number(one.blue)]);
      lamp.intensity = power * strength();
    });
  };
};
