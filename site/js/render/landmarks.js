import { attribute, mix, step, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { rgb, snowOn, std } from './tsl.js';

export function makeLandmarks(G) {
  const group = new THREE.Group();
  const solid = (g, node, x, y, z, ry = 0, rough = 0.8) => {
    const m = new THREE.Mesh(g, std(node, rough));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const copper = snowOn(rgb('#6fa592'), 0.5),
    stone = rgb('#a8926c'),
    X = G.extra;
  if (X.library) {
    const [x, z, r] = X.library;
    solid(new THREE.CylinderGeometry(r, r, 16, 16), stone, x, 8, z);
    solid(new THREE.CylinderGeometry(r * 0.62, r * 0.7, 14, 16), stone, x, 22, z);
    solid(new THREE.ConeGeometry(r * 0.82, 24, 16), copper, x, 40, z);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283;
      solid(new THREE.ConeGeometry(1.5, 9, 4), stone, x + Math.cos(a) * r, 20, z + Math.sin(a) * r);
    }
  }
  if (X.peace) {
    const [x, z] = X.peace,
      clock = solid(new THREE.BoxGeometry(11.6, 5.6, 11.6), stone, x, 64, z, -X.peace[2]);
    for (const [dx, dz, ry] of [
      [0, 5.95, 0],
      [0, -5.95, Math.PI],
      [5.95, 0, Math.PI / 2],
      [-5.95, 0, -Math.PI / 2],
    ]) {
      const f = new THREE.Mesh(
        new THREE.CircleGeometry(2.3, 24),
        new THREE.MeshStandardNodeMaterial({ color: '#f5efdc', emissive: '#ffe7b0', emissiveIntensity: 0.5 }),
      );
      f.position.set(dx, 0, dz);
      f.rotation.y = ry;
      clock.add(f);
    }
    solid(new THREE.CylinderGeometry(0.15, 0.25, 14, 6), rgb('#d8d2c4'), x, 98, z);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshStandardNodeMaterial({ side: 2 }));
    flag.material.colorNode = mix(
      rgb('#d3202a'),
      vec3(0.95),
      step(0.25, attribute('uv', 'vec2').x).mul(step(attribute('uv', 'vec2').x, 0.75)),
    );
    flag.position.set(x + 3, 103, z);
    group.add(flag);
  }
  if (X.gallery) {
    const [x, z] = X.gallery;
    const _g = solid(new THREE.CylinderGeometry(9, 14, 30, 8), rgb('#9fc4cc'), x + 45, 15, z + 40, 0, 0.15);
    solid(new THREE.ConeGeometry(9.5, 12, 8), rgb('#b7d8de'), x + 45, 36, z + 40, 0, 0.15);
  }
  if (X.aberdeen) {
    const [x, z, _a] = X.aberdeen;
    solid(new THREE.SphereGeometry(12, 20, 10, 0, 6.3, 0, 1.6), copper, x, 15, z);
    solid(new THREE.CylinderGeometry(2, 2, 6, 8), rgb('#f1e6cf'), x, 29, z);
  }
  return group;
}
