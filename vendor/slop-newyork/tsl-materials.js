import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';

export const cityUniforms = {
  uSkyHorizonColor: uniform(new THREE.Color(0xebd1b5)),
  uInteriorGlow: uniform(0.78),
  uMipBias: uniform(0)
};
