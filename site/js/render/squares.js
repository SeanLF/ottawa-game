import { mix, positionGeometry, step, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { rng } from '../core/geom.js';
import { box, round } from '../core/space.js';
import { clearOfLens, rgb, std } from './tsl.js';

const STALL = (x, z, yaw) => [box(x, z, yaw, 3.4, 1.6, 1), box(x, z, yaw, 4.2, 3.2, 3.4, 2.2)];
const BROLLY = (x, z) => [round(x, z, 0.8, 0.8), round(x, z, 2, 3.1, 2.2)];
const PLAY = (x, z) => [round(x, z, 6, 0.1), round(x + 2.4, z + 1, 1.7), round(x - 2.4, z - 1, 1.6, 2.4)];

export function makeLife(B, placed) {
  const mk = (geo, node, L) => {
    const m = new THREE.InstancedMesh(geo, clearOfLens(std(node, 0.7), 0.6, 1.5), L.length || 1),
      M = new THREE.Matrix4(),
      c = new THREE.Color();
    L.forEach(([x, z, a, s, col], i) => {
      M.makeRotationY(a)
        .scale(new THREE.Vector3(s, s, s))
        .setPosition(x, 0.3, z);
      m.setMatrixAt(i, M);
      m.setColorAt(i, c.set(col));
    });
    m.count = L.length;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  };
  const g = new THREE.Group(),
    stalls = [],
    brolly = [],
    sand = [],
    dome = [],
    slide = [],
    stages = new Map(),
    _posts = [],
    C = ['#c4262a', '#f1e9d8', '#1f7a68', '#e0a02f', '#2a6496', '#e27a3f', '#d98a9c'],
    pick = (R) => C[(R() * C.length) | 0];
  for (let b = 0; b < B.n; b++) {
    const [x, z] = B.at(b),
      R = rng(b * 7 + 3),
      t = B.park[b];
    if (t === 2) {
      const a = R() * 3;
      for (let i = -3; i <= 3; i++)
        for (let j = -2; j <= 2; j++) {
          const empty = R() < 0.2;
          const u = i * 7,
            v = j * 7.5,
            px = x + u * Math.cos(a) - v * Math.sin(a),
            pz = z + u * Math.sin(a) + v * Math.cos(a);
          if (!B.inside(b, px, pz, 3)) continue;
          if (empty) {
            if (!stages.has(b) && placed.claim([round(px, pz, 2, 0.02)])) stages.set(b, [px, pz, -a]);
            continue;
          }
          const stall = R() < 0.55;
          const colour = pick(R);
          if (!placed.claim(stall ? STALL(px, pz, -a) : BROLLY(px, pz), 0.5)) continue;
          (stall ? stalls : brolly).push([px, pz, -a, 1, colour]);
        }
    } else if (t < 3 && (t === 1 || R() < 0.45)) {
      if (!B.inside(b, x, z, t ? 8 : 19) || !placed.claim(PLAY(x, z))) continue;
      const a = R() * 6.28;
      sand.push([x, z, a, 1, '#ecd9a8']);
      dome.push([x + 2.4, z + 1, a, 1, pick(R)]);
      slide.push([x - 2.4, z - 1, a, 1, pick(R)]);
    }
  }
  g.userData.spots = {
    stall: stalls.map(([px, pz, a]) => [px, pz, a, null, 0.8]),
    table: brolly,
    stage: [...stages.values()],
  };
  const two = (A, Bg) => {
    const p = [],
      n = [];
    for (const q of [A, Bg]) {
      const h = q.index ? q.toNonIndexed() : q;
      p.push(...h.attributes.position.array);
      n.push(...h.attributes.normal.array);
    }
    const o = new THREE.BufferGeometry();
    o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    return o;
  };
  const y = positionGeometry.y,
    w = vec3(1),
    wood = rgb('#6d4d33');
  g.add(
    mk(
      two(
        new THREE.BoxGeometry(3.4, 1, 1.6).translate(0, 0.5, 0),
        new THREE.ConeGeometry(3, 1, 4)
          .rotateY(Math.PI / 4)
          .scale(1, 1, 0.75)
          .translate(0, 2.9, 0),
      ),
      mix(wood, w, step(1.5, y)),
      stalls,
    ),
  );
  g.add(
    mk(
      two(
        new THREE.CylinderGeometry(0.8, 0.8, 0.75, 8).translate(0, 0.4, 0),
        new THREE.ConeGeometry(2, 0.8, 8).translate(0, 2.7, 0),
      ),
      mix(wood, w, step(1.5, y)),
      brolly,
    ),
  );
  g.add(mk(new THREE.CylinderGeometry(6, 6, 0.12, 20), w, sand));
  g.add(mk(new THREE.IcosahedronGeometry(1.7, 1).scale(1, 1.2, 1), w, dome));
  g.add(
    mk(
      two(
        new THREE.BoxGeometry(1.2, 2.4, 1.2).translate(0, 1.2, 0),
        new THREE.BoxGeometry(0.9, 0.12, 4).rotateX(0.6).translate(0, 1.15, 2),
      ),
      w,
      slide,
    ),
  );
  return g;
}
