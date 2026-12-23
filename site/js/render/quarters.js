import { attribute, mix, varying, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { rng } from '../core/geom.js';
import { box, round } from '../core/space.js';
import { clearOfLens, std } from './tsl.js';
import { cityUniforms as U } from './uniforms.js';

const ROOM = {
  hoop: (x, z, yaw) => [box(x, z, yaw, 15.6, 9.4, 3.6)],
  ramp: (x, z, yaw) => [box(x, z, yaw, 6.2, 6.8, 1.7)],
  frame: (x, z, yaw) => [box(x + Math.sin(yaw) * 2, z + Math.cos(yaw) * 2, yaw, 4.8, 9, 4.6)],
  shelf: (x, z, yaw) => [box(x, z, yaw, 2.3, 1, 1.5)],
  cafe: (x, z, yaw) => [box(x, z, yaw, 2.4, 0.8, 1), round(x, z, 1.45, 2.8, 2.15)],
  stall: (x, z, yaw) => [box(x, z, yaw, 2.7, 1.3, 1.1), box(x, z, yaw, 2.9, 2, 2.7, 2.05)],
  bench: (x, z, yaw) => [box(x + Math.sin(yaw) * 0.25, z + Math.cos(yaw) * 0.25, yaw, 1.9, 1.1, 0.95)],
};
const COURTS = {
  3: [
    ['hoop', -9, 0, '#d9632f'],
    ['ramp', 9, -4, '#c9c6be'],
    ['ramp', 9, 7, '#c9c6be'],
    ['frame', 0, 11, '#f2c14b'],
  ],
  5: [
    ['frame', 0, 4, '#c4262a'],
    ['frame', 9, -5, '#1f7a68'],
  ],
};

export function layCourts(B, placed) {
  const out = [];
  for (let b = 0; b < B.n; b++) {
    if (!B.park[b]) continue;
    const [mx, mz] = B.at(b);
    const a = rng(b * 13 + 5)() * 3;
    for (const [kind, u, v, colour] of COURTS[B.dist[b] - 1] ?? []) {
      const x = mx + u * Math.cos(a) - v * Math.sin(a);
      const z = mz + u * Math.sin(a) + v * Math.cos(a);
      if (B.inside(b, x, z, 2.5) && placed.claim(ROOM[kind](x, z, -a))) out.push([kind, [x, z, -a, colour]]);
    }
  }
  return out;
}

export function makeDistricts(_G, B, placed, courts) {
  const g = new THREE.Group(),
    L = { cafe: [], bench: [], stall: [], hoop: [], ramp: [], frame: [], shelf: [] },
    lay = (kind, x, z, yaw, colour, margin) => {
      if (placed.claim(ROOM[kind](x, z, yaw), margin)) L[kind].push([x, z, yaw, colour]);
    },
    bulbs = [],
    wires = [],
    C = ['#b8322c', '#f1e9d8', '#1f6b5e', '#dc9a2c', '#275d8c'];
  for (const [kind, court] of courts) L[kind].push(court);
  for (let b = 0; b < B.n; b++) {
    const d = B.dist[b] - 1;
    if (d < 0) continue;
    const P = B.ring(b),
      R = rng(b * 13 + 5),
      [mx, mz] = B.at(b),
      sq = B.park[b],
      pick = (c) => c[(R() * c.length) | 0];
    if (sq) {
      const a = R() * 3,
        put = (kind, u, v, c) => {
          const x = mx + u * Math.cos(a) - v * Math.sin(a),
            z = mz + u * Math.sin(a) + v * Math.cos(a);
          if (B.inside(b, x, z, 2.5)) lay(kind, x, z, kind === 'bench' ? Math.atan2(mx - x, mz - z) : -a, c);
        };
      if (d === 1 || d === 6) for (let k = -2; k < 3; k++) put('shelf', k * 4, 0, pick(C));
      for (let k = 0; k < 14; k++) put('bench', (R() - 0.5) * 34, (R() - 0.5) * 34, '#8a6238');
    }
    for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
      const ax = P[j],
        az = P[j + 1],
        bx = P[i],
        bz = P[i + 1],
        l = Math.hypot(bx - ax, bz - az);
      if (l < 12) continue;
      let nx = (bz - az) / l,
        nz = -(bx - ax) / l;
      if (((ax + bx) / 2 - mx) * nx + ((az + bz) / 2 - mz) * nz < 0) {
        nx = -nx;
        nz = -nz;
      }
      const yaw = Math.atan2(nx, nz),
        rate = [0.55, 0.4, 0.6, 0.25, 0.7, 0.22, 0.35, 0.4, 0.35, 0.12][d];
      if (!sq)
        for (let t = 4; t < l - 3; t += 4.2) {
          const x = ax + ((bx - ax) * t) / l,
            z = az + ((bz - az) * t) / l,
            o = R(),
            e = 1.55;
          if (o < rate)
            lay('cafe', x + nx * e, z + nz * e, yaw, pick(d === 2 ? ['#7a2f5c', '#275d8c', '#1c1d22'] : C), 0.05);
          else if (d === 0 && o < 0.82) lay('stall', x + nx * 1.5, z + nz * 1.5, yaw, pick(C), 0.05);
          else if (o > (d === 9 ? 0.6 : 0.86)) lay('bench', x + nx * 1, z + nz * 1, yaw, '#8a6238', 0.05);
        }
      if ([0, 2, 4, 7, 8].includes(d) && l > 24 && R() < 0.8)
        for (let t = 9; t < l - 4; t += 13) {
          const x = ax + ((bx - ax) * t) / l,
            z = az + ((bz - az) * t) / l,
            w = 6.5;
          let q = null;
          for (let k = 0; k < 9; k++) {
            const u = k / 8,
              p = [
                x + nx * w * 2 * (u - 0.02) - nx,
                6.2 - Math.sin(Math.PI * u) * 1.1,
                z + nz * w * 2 * (u - 0.02) - nz,
              ];
            bulbs.push(p);
            if (q) wires.push(...q, ...p);
            q = p;
          }
        }
    }
  }
  const two = (...A) => {
    const p = [],
      n = [],
      c = [];
    for (const [q, h] of A) {
      const e = q.index ? q.toNonIndexed() : q,
        k = new THREE.Color(h || '#fff');
      p.push(...e.attributes.position.array);
      n.push(...e.attributes.normal.array);
      for (let i = 0; i < e.attributes.position.count; i++) c.push(k.r, k.g, k.b, h ? 0 : 1);
    }
    const o = new THREE.BufferGeometry();
    o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    o.setAttribute('tone', new THREE.Float32BufferAttribute(c, 4));
    return o;
  };
  const bx = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z),
    cy = (r, h, x, y, z, n = 8) => new THREE.CylinderGeometry(r, r, h, n).translate(x, y, z),
    wd = '#7a5535',
    bk = '#22262b';
  const GEO = {
    cafe: two(
      [cy(0.36, 0.04, 0, 0.74, 0), '#d9d2c2'],
      [cy(0.03, 0.74, 0, 0.37, 0, 5), bk],
      [bx(0.38, 0.04, 0.38, 0.8, 0.46, 0), wd],
      [bx(0.04, 0.45, 0.38, 0.98, 0.68, 0), wd],
      [bx(0.38, 0.04, 0.38, -0.8, 0.46, 0), wd],
      [bx(0.04, 0.45, 0.38, -0.98, 0.68, 0), wd],
      [cy(0.025, 2.3, 0, 1.2, 0, 5), bk],
      [new THREE.ConeGeometry(1.45, 0.5, 8).translate(0, 2.45, 0)],
    ),
    bench: two(
      [bx(1.7, 0.07, 0.45, 0, 0.46, 0)],
      [bx(1.7, 0.4, 0.06, 0, 0.74, -0.22)],
      [bx(0.08, 0.46, 0.4, 0.7, 0.23, 0), bk],
      [bx(0.08, 0.46, 0.4, -0.7, 0.23, 0), bk],
    ),
    stall: two(
      [bx(2.6, 0.85, 1.1, 0, 0.45, 0), wd],
      [bx(2.4, 0.18, 0.9, 0, 0.95, 0), '#c7772e'],
      [cy(0.03, 2.3, 1.25, 1.2, 0.5, 5), bk],
      [cy(0.03, 2.3, -1.25, 1.2, 0.5, 5), bk],
      [new THREE.BoxGeometry(2.9, 0.06, 1.9).rotateX(0.22).translate(0, 2.4, 0.1)],
    ),
    hoop: two(
      [bx(15, 0.06, 9, 0, 0.03, 0)],
      [cy(0.08, 3.4, 7.6, 1.7, 0), bk],
      [cy(0.08, 3.4, -7.6, 1.7, 0), bk],
      [bx(0.06, 1.1, 1.8, 7.2, 3.3, 0), '#fff'],
      [bx(0.06, 1.1, 1.8, -7.2, 3.3, 0), '#fff'],
      [bx(0.1, 0.07, 9, 0, 0.05, 0), '#fff'],
    ),
    ramp: two(
      [
        new THREE.CylinderGeometry(3, 3, 6, 16, 1, false, 0, Math.PI)
          .rotateZ(Math.PI / 2)
          .scale(1, 0.55, 1)
          .translate(0, 0, 0),
      ],
      [bx(6, 1.6, 0.15, 0, 0.8, 3.2), '#8f8c85'],
    ),
    frame: two(
      ...[0, 1, 2, 3].flatMap((k) => [[cy(0.06, 3.4, k % 2 ? 2 : -2, 1.7, k > 1 ? 2 : -2, 6)]]),
      [bx(4.2, 0.12, 4.2, 0, 2.1, 0)],
      [bx(4.2, 0.1, 0.1, 0, 3.4, 2)],
      [bx(4.2, 0.1, 0.1, 0, 3.4, -2)],
      [new THREE.BoxGeometry(1, 0.1, 4.6).rotateX(0.5).translate(1, 1.05, 4), '#f2c14b'],
      [new THREE.ConeGeometry(1.9, 1.3, 4).rotateY(0.785).translate(-0.6, 4.1, 0), '#275d8c'],
    ),
    shelf: two(
      [bx(2.2, 1.1, 0.8, 0, 0.55, 0), wd],
      [bx(2, 0.25, 0.7, 0, 1.2, 0)],
      [bx(2, 0.2, 0.5, 0, 1.4, 0), '#e9dcc0'],
    ),
  };
  const tone = attribute('tone', 'vec4'),
    tint = varying(attribute('iC', 'vec3')),
    M = new THREE.Matrix4(),
    col = new THREE.Color(),
    mat = clearOfLens(std(mix(tone.rgb, tint, tone.a), 0.75), 0.6, 1.5);
  for (const k in L) {
    const cells = new Map();
    for (const e of L[k]) {
      const id = `${Math.floor(e[0] / 400)},${Math.floor(e[1] / 400)}`;
      (cells.get(id) ?? cells.set(id, []).get(id)).push(e);
    }
    for (const l of cells.values()) {
      const q = GEO[k].clone(),
        c = new Float32Array(l.length * 3);
      q.setAttribute('iC', new THREE.InstancedBufferAttribute(c, 3));
      const m = new THREE.InstancedMesh(q, mat, l.length);
      l.forEach(([x, z, a, h], i) => {
        M.makeRotationY(a).setPosition(x, 0.24, z);
        m.setMatrixAt(i, M);
        col.set(h);
        c.set([col.r, col.g, col.b], i * 3);
      });
      m.castShadow = m.receiveShadow = true;
      m.userData.at = [l[0][0], l[0][1]];
      m.computeBoundingSphere();
      g.add(m);
    }
  }
  const bm = new THREE.MeshBasicNodeMaterial({ fog: false });
  bm.colorNode = vec3(1, 0.72, 0.36).mul(U.uInteriorGlow.mul(5).add(0.7));
  const bi = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.09, 0), bm, bulbs.length || 1);
  bulbs.forEach((p, i) => {
    M.makeTranslation(...p);
    bi.setMatrixAt(i, M);
  });
  bi.frustumCulled = false;
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
  const wl = new THREE.LineSegments(wg, new THREE.LineBasicNodeMaterial({ color: '#2a2a2a' }));
  const near = new THREE.Group();
  near.add(bi, wl);
  g.add(near);
  g.userData.update = (c) => {
    near.visible = c.y < 500;
    for (const m of g.children)
      if (m.userData.at) m.visible = Math.hypot(m.userData.at[0] - c.x, m.userData.at[1] - c.z, c.y) < 1300;
  };
  g.userData.spots = L;
  g.userData.count = Object.fromEntries(Object.entries(L).map(([k, l]) => [k, l.length]));
  return g;
}
