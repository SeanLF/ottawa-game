import {
  abs,
  attribute,
  cameraPosition,
  float,
  fract,
  length,
  max,
  mix,
  positionWorld,
  smoothstep,
  step,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ribbons } from './meshes.js';
import { noise, rgb, snowOn, std } from './tsl.js';

function tramMaterial() {
  const u = attribute('uv', 'vec2').x,
    a = abs(u),
    xz = positionWorld.xz,
    d = length(positionWorld.sub(cameraPosition)),
    nr = float(1).sub(smoothstep(500, 1800, d));
  const rail = (o) => step(abs(a.sub(o)), 0.07),
    r = max(rail(1.05), rail(2.55)).mul(nr);
  const gr = snowOn(mix(rgb('#5f8c3e'), rgb('#79a04c'), noise(xz.mul(0.4))), 0.7),
    cyc = rgb('#a34a35'),
    pv = snowOn(rgb('#c6b9a3'), 0.5);
  const c = mix(mix(gr, pv, step(3.3, a)), cyc, step(3.9, a).mul(step(a, 5.6)));
  const line = step(abs(a.sub(4.75)), 0.06)
    .mul(step(0.5, fract(attribute('uv', 'vec2').y.div(4))))
    .mul(nr);
  const m = std(mix(mix(c, rgb('#5d6166'), r), vec3(0.9), line));
  m.polygonOffset = true;
  m.polygonOffsetFactor = -1;
  return m;
}

export function makeTracks(G, B) {
  const group = new THREE.Group();
  const rails = ribbons(
    G.trams.map((t) => t.p),
    6.6,
    0.34,
    tramMaterial(),
  );
  const cycle = std(snowOn(mix(rgb('#a34a35'), rgb('#c9bda8'), step(1.9, attribute('uv', 'vec2').x.abs())), 0.3));
  const court = std(snowOn(mix(rgb('#cbbb9d'), rgb('#bba98a'), noise(positionWorld.xz.mul(0.8))), 0.45));
  court.polygonOffset = true;
  court.polygonOffsetFactor = -1;
  group.add(
    rails,
    ribbons([G.ride], 2.8, 0.42, cycle),
    ribbons(G.edge, 4.6, 0.4, cycle),
    ribbons(B.paths.filter(Boolean), 2.1, 0.29, court),
  );
  return group;
}
