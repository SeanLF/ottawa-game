import { mix, positionGeometry, step } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { rng } from '../core/geom.js';
import { rgb, std } from './tsl.js';

export function makeSails(land) {
  const M4 = new THREE.Matrix4();
  const sails = new THREE.InstancedMesh(
    new THREE.ConeGeometry(3.2, 13, 3, 1).scale(1, 1, 0.12),
    std(rgb('#fbf6ea')),
    150,
  );
  {
    const R = rng(9);
    let n = 0;
    for (let i = 0; i < 9000 && n < 150; i++) {
      const x = -9000 + R() * 20000;
      const z = -6500 + R() * 13500;
      const level = land.waterAt(x, z);
      if (level === undefined) continue;
      const open = [60, 170].every((r) =>
        [0, 1, 2, 3].every((k) => land.waterAt(x + Math.cos(k * 1.571) * r, z + Math.sin(k * 1.571) * r) === level),
      );
      if (!open) continue;
      M4.makeRotationY(R() * 0.8);
      M4.setPosition(x, level + 7.6, z);
      sails.setMatrixAt(n++, M4);
    }
    sails.count = n;
    sails.frustumCulled = false;
  }
  return sails;
}
export function makeAirships() {
  const group = new THREE.Group();
  const ships = [0, 1, 2, 3].map((i) => {
    const g = new THREE.Group(),
      h = new THREE.Mesh(
        new THREE.SphereGeometry(1, 24, 14).scale(15, 14, 52),
        std(mix(rgb('#f3ede0'), rgb('#c4161c'), step(positionGeometry.y.abs(), 1.6)), 0.4),
      ),
      c = new THREE.Mesh(new THREE.BoxGeometry(5, 4, 20), std(rgb('#2b3a44'), 0.3));
    c.position.y = -15;
    h.castShadow = true;
    g.add(h, c);
    group.add(g);
    return { g, i };
  });

  group.userData.update = (T, show) => {
    for (const { g, i } of ships) {
      const a = T * 0.012 + i * 1.7,
        r = 2200 + i * 1500;
      g.position.set(Math.cos(a) * r + 300, 420 + i * 70, Math.sin(a) * r + 1800);
      g.rotation.y = -a;
      g.visible = show;
    }
  };
  return group;
}
