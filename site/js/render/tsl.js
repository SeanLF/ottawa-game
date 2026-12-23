import {
  bool,
  dot,
  Fn,
  float,
  floor,
  fract,
  interleavedGradientNoise,
  mix,
  positionView,
  screenCoordinate,
  sin,
  smoothstep,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { cityUniforms, uSnow } from './uniforms.js';

export const rgb = (h) => {
  const c = new THREE.Color(h);
  return vec3(c.r, c.g, c.b);
};

export const hash = Fn(([p]) => fract(sin(dot(fract(p.mul(0.0137)).mul(1024), vec2(12.9898, 78.233))).mul(43758.5453)));

export const noise = Fn(([p]) => {
  const i = floor(p),
    f = fract(p),
    u = f.mul(f).mul(float(3).sub(f.mul(2)));
  return mix(
    mix(hash(i), hash(i.add(vec2(1, 0))), u.x),
    mix(hash(i.add(vec2(0, 1))), hash(i.add(vec2(1, 1))), u.x),
    u.y,
  );
});

export const snowOn = (col, amt = 1) => mix(col, vec3(0.86, 0.9, 0.96), uSnow.mul(amt));

export function clearOfLens(material, from, to) {
  const near = smoothstep(from, to, positionView.length());
  material.maskNode = near.greaterThan(interleavedGradientNoise(screenCoordinate.xy).mul(0.98).add(0.01));
  material.maskShadowNode = bool(true);
  return material;
}

export const night = smoothstep(0.35, 1, cityUniforms.uInteriorGlow);
export const lampLight = vec3(1, 0.8, 0.56).mul(mix(0.85, 1.15, night));

export const std = (node, rough = 0.95) => {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: rough });
  m.colorNode = node;
  return m;
};
