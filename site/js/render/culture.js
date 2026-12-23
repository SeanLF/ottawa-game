import { float, fract, mix, positionGeometry, step, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { rgb, snowOn, std } from './tsl.js';
import { cityUniforms as U } from './uniforms.js';

export function makeCulture(G) {
  const g = new THREE.Group(),
    M = new THREE.Matrix4(),
    S = new THREE.Vector3(),
    glow = U.uInteriorGlow,
    y = positionGeometry.y,
    put = (geo, mat, L) => {
      const m = new THREE.InstancedMesh(geo, mat, L.length || 1);
      L.forEach(([x, h, z, a, sx, sy, sz, c], i) => {
        M.makeRotationY(a)
          .scale(S.set(sx, sy, sz))
          .setPosition(x, h, z);
        m.setMatrixAt(i, M);
        m.setColorAt(i, new THREE.Color(c || '#fff'));
      });
      m.count = L.length;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      g.add(m);
      return m;
    };
  const by = (k) => G.venues.filter((v) => k.includes(v[1])),
    pal = ['#c2452f', '#e9dcc0', '#2c5c63', '#d9a03c', '#8a3f4a', '#dfe6e4', '#f1ece0', '#3a3560', '#d8693f'],
    an = (v) => (v[2] * 13 + v[3] * 7) % 6.28;
  const front = std(
    mix(
      vec3(1),
      rgb('#22313a'),
      step(0.5, fract(positionGeometry.x.mul(9).add(positionGeometry.z.mul(9)))).mul(step(y, 0.1)),
    ),
    0.6,
  );
  front.emissiveNode = vec3(1, 0.72, 0.4)
    .mul(glow.sub(0.35).max(0))
    .mul(step(0.5, fract(positionGeometry.x.mul(9).add(positionGeometry.z.mul(9)))))
    .mul(step(y, 0.1))
    .mul(2.6);
  put(
    new THREE.CylinderGeometry(1, 1, 1, 28),
    front,
    by([2, 3]).map((v) => [v[2], 6.5, v[3], 0, v[4] * 0.8, 13, v[4] * 0.8, pal[v[1]]]),
  );
  put(
    new THREE.SphereGeometry(1, 28, 10, 0, 6.3, 0, 1.571),
    std(snowOn(rgb('#6fa592'), 0.6), 0.5),
    by([2, 3]).map((v) => [v[2], 13, v[3], 0, v[4] * 0.8, v[4] * 0.36, v[4] * 0.8]),
  );
  put(
    new THREE.BoxGeometry(1, 1, 1),
    front,
    by([0, 4, 6, 7, 8]).map((v) => [v[2], 7, v[3], an(v), v[4] * 1.35, 14, v[4] * 1.05, pal[v[1]]]),
  );
  const mq = new THREE.MeshStandardNodeMaterial({ roughness: 0.5 });
  mq.emissiveNode = vec3(1, 0.5, 0.22).mul(glow.sub(0.3).max(0)).mul(3);
  put(
    new THREE.BoxGeometry(1, 1, 1),
    mq,
    by([0, 4, 7, 8]).flatMap((v) => {
      const a = an(v),
        d = v[4] * 0.56;
      return [
        [v[2] + Math.sin(a) * d, 5, v[3] + Math.cos(a) * d, a, v[4] * 0.9, 1.6, 2.6, '#fff1d6'],
        [
          v[2] + Math.sin(a) * d * 0.98,
          13,
          v[3] + Math.cos(a) * d * 0.98,
          a,
          1.4,
          12,
          1.2,
          v[1] === 7 ? '#ff5fa2' : '#e2461d',
        ],
      ];
    }),
  );
  const gable = new THREE.CylinderGeometry(1, 1, 1, 3, 1)
    .rotateX(Math.PI / 2)
    .rotateZ((Math.PI / 2) * 0)
    .rotateY(0);
  put(
    new THREE.BoxGeometry(1, 1, 1),
    std(rgb('#8c6843'), 0.8),
    by([1]).map((v) => [v[2], 3, v[3], an(v), v[4] * 1.3, 6, v[4] * 0.95]),
  );
  put(
    gable,
    std(snowOn(rgb('#34444a')), 0.7),
    by([1]).map((v) => [v[2], 7.4, v[3], an(v), v[4] * 0.8, 3.6, v[4] * 1.05]),
  );
  put(
    new THREE.CylinderGeometry(0.8, 1.1, 1, 8),
    std(rgb('#a8472f'), 0.8),
    by([1]).map((v) => [v[2] + v[4] * 0.3, 9, v[3], 0, 1, 18, 1]),
  );
  const _vault = (o = {}) =>
    new THREE.CylinderGeometry(1, 1, 1, 18, 1, !!o.open, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
  put(
    new THREE.CylinderGeometry(1, 1, 1, 24, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2),
    std(snowOn(mix(rgb('#c8d8dc'), rgb('#7f979e'), step(0.85, fract(positionGeometry.z.mul(8)))), 0.6), 0.3),
    by([5]).map((v) => [v[2], 0.3, v[3], an(v), v[4] * 0.75, 14, v[4] * 1.5]),
  );
  // arcades: a glazed vault on arches, open at both ends and lit at night
  const A = G.arcades,
    gl = new THREE.MeshStandardNodeMaterial({
      transparent: true,
      side: 2,
      roughness: 0.12,
      metalness: 0.1,
      depthWrite: false,
    });
  gl.colorNode = snowOn(vec3(0.78, 0.88, 0.9), 0.5);
  gl.opacityNode = float(0.3);
  gl.emissiveNode = vec3(1, 0.75, 0.42).mul(glow.sub(0.35).max(0)).mul(0.55);
  const roof = put(
    new THREE.CylinderGeometry(1, 1, 1, 14, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2),
    gl,
    A.map((a) => [a[0], 6.2, a[1], a[2], 5, 2.6, a[3]]),
  );
  roof.castShadow = false;
  const ribs = [],
    posts = [],
    lamps = [];
  for (const [x, z, a, l] of A)
    for (let t = -l / 2; t <= l / 2 + 0.1; t += l / Math.round(l / 7)) {
      const X = x + Math.sin(a) * t,
        Z = z + Math.cos(a) * t;
      ribs.push([X, 6.2, Z, a, 5, 2.6, 5, '#2f5a50']);
      for (const s of [-5, 5]) posts.push([X + Math.cos(a) * s, 3.1, Z - Math.sin(a) * s, a, 1, 6.2, 1, '#2f5a50']);
      lamps.push([X, 6.3, Z, a, 1, 1, 1]);
    }
  put(new THREE.TorusGeometry(1, 0.03, 5, 16, Math.PI), std(vec3(1), 0.5), ribs);
  put(new THREE.CylinderGeometry(0.1, 0.13, 1, 6), std(vec3(1), 0.5), posts);
  const lm = new THREE.MeshBasicNodeMaterial({ fog: false });
  lm.colorNode = mix(rgb('#d9452b'), vec3(1, 0.45, 0.2), 0.5).mul(glow.mul(2.4).add(0.4));
  put(new THREE.SphereGeometry(0.38, 8, 6).scale(1, 1.25, 1), lm, lamps).castShadow = false;
  return g;
}
