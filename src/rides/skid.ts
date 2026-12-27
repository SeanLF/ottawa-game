import * as THREE from "three";
import { plume } from "../traffic/plume";
import { trail } from "./trail";

import drift from "./drift.json";

const FROM = drift.drift,
  HIGH = 0.12,
  UP = new THREE.Vector3(0, 1, 0),
  ONE = new THREE.Vector3(1, 1, 1);
/** What sliding tyres leave: two dark lines on the road, and smoke. */
export const skid = (scene: THREE.Scene) => {
  const lines = trail(scene, 2, 0.17, 0.28, "tyres", "0.9", 0x15161a),
    smoke = plume(scene, 2),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    place = new THREE.Matrix4();
  return (
    p: { x: number; y: number; z: number; face: number; drift: number } | null,
    rear: number,
    wide: number,
  ): void => {
    smoke.begin();
    if (p) {
      const c = Math.cos(p.face),
        s = Math.sin(p.face),
        on = p.drift > FROM;
      for (const side of [1, -1]) {
        const x = p.x + c * rear * 0.7 - s * side * wide * 0.42,
          y = p.y + s * rear * 0.7 + c * side * wide * 0.42;
        lines.draw(side > 0 ? 0 : 1, x, y, p.z, on);
        if (on)
          smoke.put(
            place.compose(at.set(x, p.z + HIGH, -y), turn.setFromAxisAngle(UP, p.face + Math.PI / 2), ONE),
            { at: [0, 0, 0], to: [0, 1, 0], fume: true },
            Math.min(1, p.drift * 1.3),
            p.z,
            0,
            0,
          );
      }
    }
    smoke.end();
  };
};
