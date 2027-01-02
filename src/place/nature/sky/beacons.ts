import * as THREE from "three";
import { cameraPosition, dot, float, instanceIndex, normalize, vec2 } from "three/tsl";
import { me } from "../../../base/core/runtime-globals.ts";
import { billboard, flock } from "../../../base/drawing/shader-nodes/billboard.ts";
import { now } from "../../../base/drawing/shader-nodes/frame-uniforms.ts";
import { type Lit, sweeping } from "./searchlights.ts";

const MOST = 48;
const flares = () =>
  flock(MOST, (spot) => {
    const eye = cameraPosition.sub(spot.xyz),
      far = eye.length(),
      angle = now.time.mul(4.2).add(float(instanceIndex).mul(2.4)),
      face = dot(normalize(vec2(eye.x, eye.z)), vec2(angle.cos(), angle.sin())).max(0);
    return billboard("beacon", {
      place: spot.xyz.add(eye.div(far).mul(0.25)),
      size: far.mul(0.012).add(now.night.mul(0.35)).add(0.45),
      shows: face.pow(5).mul(1.5).add(0.12).min(1),
    });
  });
export const beacons = (scene: THREE.Scene, most = 40) => {
  const lamps = flares(),
    light = sweeping(scene, most),
    lit: Lit[] = [],
    at = new THREE.Vector3();
  scene.add(lamps.mesh);
  return {
    begin: () => {
      lamps.begin();
      lit.length = 0;
    },
    put: (place: THREE.Matrix4, at2: [number, number, number][]) => {
      at2.forEach((l, k) => {
        at.set(...l).applyMatrix4(place);
        if (!k) lit.push({ x: at.x, y: at.y + 0.1, z: at.z, phase: lamps.count * 2.4 });
        lamps.put(at.x, at.y, at.z);
      });
    },
    end: () => {
      lamps.end();
      light(lit, me.x, -me.y);
    },
  };
};
