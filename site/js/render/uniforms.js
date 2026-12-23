import { uniform } from 'three/tsl';
import * as THREE from 'three/webgpu';
// The live values lighting.js drives, and the seasons
export const cityUniforms = {
  uSunColor: uniform(new THREE.Color()),
  uSkyTopColor: uniform(new THREE.Color()),
  uSkyHorizonColor: uniform(new THREE.Color()),
  uSkySunDir: uniform(new THREE.Vector3(0, 1, 0)),
  uInteriorGlow: uniform(0.5),
  uRoadWetness: uniform(0),
  uCanyonBounce: uniform(0.5),
};
export const uSnow = uniform(0),
  uFall = uniform(0),
  uSpring = uniform(0);
// Inside these circles (x, z, radius) the detailed trees and people replace the simple ones; uClock is the crowd's time
export const uNearTrees = uniform(new THREE.Vector3()),
  uNearFolk = uniform(new THREE.Vector3()),
  uClock = uniform(0);
