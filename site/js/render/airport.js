import { abs, attribute, fract, mix, positionWorld, step, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { flatMesh, ribbons } from './meshes.js';
import { noise, rgb, snowOn, std } from './tsl.js';

export function makeAirport(A) {
  const g = new THREE.Group(),
    u = attribute('uv', 'vec2'),
    tar = snowOn(mix(rgb('#4c5054'), rgb('#5d6165'), noise(positionWorld.xz.mul(0.05))), 0.15),
    rw = std(mix(tar, vec3(0.92), step(abs(u.x), 0.5).mul(step(0.45, fract(u.y.div(60))))), 0.9),
    tx = std(mix(tar, rgb('#c9a02c'), step(abs(u.x), 0.18)), 0.9);
  g.add(flatMesh(A.apron, 0.5, std(snowOn(rgb('#8d9092'), 0.2))));
  g.add(
    ribbons(
      A.taxi.map((t) => t[0]),
      11,
      0.54,
      tx,
    ),
  );
  for (const [p, w] of A.runway) g.add(ribbons([p], (w || 45) / 2, 0.6, rw));
  for (const [ring] of A.terminal) {
    const s = new THREE.Shape(ring.flatMap((v, i) => (i % 2 ? [] : [new THREE.Vector2(v, -ring[i + 1])])));
    const m = new THREE.Mesh(
      new THREE.ExtrudeGeometry(s, { depth: 15, bevelEnabled: false }).rotateX(-Math.PI / 2),
      std(
        mix(rgb('#dfe7e8'), rgb('#33505c'), step(0.4, fract(positionWorld.y.div(5))).mul(step(positionWorld.y, 14.5))),
        0.35,
      ),
    );
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  const big = A.terminal.map((r) => r[0]).sort((a, b) => b.length - a.length)[0];
  if (!big) return g;
  let cx = 0,
    cz = 0;
  for (let i = 0; i < big.length; i += 2) {
    cx += (big[i] / big.length) * 2;
    cz += (big[i + 1] / big.length) * 2;
  }
  g.userData.at = [cx, cz];
  const plane = [
      [new THREE.CapsuleGeometry(1.9, 30, 4, 10).rotateX(Math.PI / 2), 0, 4, 0],
      [new THREE.BoxGeometry(33, 0.4, 4.5), 0, 3.4, 0],
      [new THREE.BoxGeometry(12, 0.3, 2.6), 0, 5, -15],
      [new THREE.BoxGeometry(0.35, 6, 3.4), 0, 8, -15.5],
    ],
    N = 8,
    M = new THREE.Matrix4();
  for (const [q, x, y, z] of plane) {
    const m = new THREE.InstancedMesh(q.translate(x, y, z), std(y > 7 ? rgb('#c4161c') : vec3(0.94), 0.4), N);
    let n = 0;
    for (let i = 0; i < big.length && n < N; i += 2) {
      const dx = big[i] - cx,
        dz = big[i + 1] - cz,
        d = Math.hypot(dx, dz);
      if (d < 60 || (i / 2) % Math.max(1, Math.floor(big.length / 2 / N))) continue;
      M.makeRotationY(Math.atan2(-dx, -dz)).setPosition(big[i] + (dx / d) * 34, 0.5, big[i + 1] + (dz / d) * 34);
      m.setMatrixAt(n++, M);
    }
    m.count = n;
    m.castShadow = true;
    m.frustumCulled = false;
    g.add(m);
  }
  return g;
}
