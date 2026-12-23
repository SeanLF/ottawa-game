// Gatineau Hills from real elevation, with the lakes, the cottages and the forest round them
import * as THREE from 'three/webgpu';
import {
  texture,
  uv,
  positionWorld,
  mix,
  float,
  vec3,
  step,
  smoothstep,
  length,
  cameraPosition,
  attribute,
} from 'three/tsl';
import { rgb, noise, std, snowOn } from './tsl.js';
import { gunzip } from '../core/bytes.js';
import { rng } from '../core/geom.js';
import { treeInstances } from './trees.js';
import { uFall, uSnow } from './uniforms.js';
export async function makeHills(H, phone) {
  const [X0, Z0, ST, NX, NZ] = H.o,
    h = new Uint16Array(await gunzip(H.h)),
    W = (NX - 1) * ST,
    D = (NZ - 1) * ST,
    g = new THREE.Group();
  const height = (x, z) => {
    const a = Math.max(0, Math.min(NX - 1.001, (x - X0) / ST)),
      b = Math.max(0, Math.min(NZ - 1.001, (z - Z0) / ST)),
      i = a | 0,
      j = b | 0,
      u = a - i,
      v = b - j,
      o = j * NX + i;
    return (
      (u + v < 1
        ? h[o] + (h[o + 1] - h[o]) * u + (h[o + NX] - h[o]) * v
        : h[o + NX + 1] + (h[o + NX] - h[o + NX + 1]) * (1 - u) + (h[o + 1] - h[o + NX + 1]) * (1 - v)) / 10
    );
  };
  const cv = document.createElement('canvas');
  cv.width = phone ? 2048 : 4096;
  cv.height = Math.round((cv.width * D) / W);
  const c = cv.getContext('2d'),
    k = cv.width / W,
    path = (r) => {
      c.beginPath();
      for (let i = 0; i < r.length; i += 2) c.lineTo((r[i] - X0) * k, (r[i + 1] - Z0) * k);
      c.closePath();
    };
  c.fillStyle = '#000';
  c.fillRect(0, 0, cv.width, cv.height);
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = '#0f0';
  for (const r of H.park) {
    path(r);
    c.fill();
  }
  c.fillStyle = '#f00';
  for (const r of [...H.rivers, ...H.lakes]) {
    path(r);
    c.fill();
  }
  const tx = new THREE.CanvasTexture(cv);
  tx.flipY = false;
  tx.anisotropy = 8;
  const P = [],
    U = [],
    I = [];
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
      const x = X0 + i * ST,
        z = Z0 + j * ST,
        y = h[j * NX + i] / 10;
      P.push(x, x < -22950 || z < -14450 ? y + 1.2 : y - 1, z);
      U.push(i / (NX - 1), j / (NZ - 1));
    }
  const out = (i) => P[i * 3] < -22900 || P[i * 3 + 2] < -14400;
  for (let j = 0; j < NZ - 1; j++)
    for (let i = 0; i < NX - 1; i++) {
      const a = j * NX + i,
        b = a + 1,
        d = a + NX,
        e = d + 1;
      if (out(a) || Math.max(P[a * 3 + 1], P[b * 3 + 1], P[d * 3 + 1], P[e * 3 + 1]) > 0) I.push(a, d, b, b, d, e);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  geo.setIndex(I);
  geo.computeVertexNormals();
  const m = texture(tx, uv()),
    wet = smoothstep(0.35, 0.65, m.r),
    p = positionWorld.xz,
    n = noise(p.mul(0.055)),
    n2 = noise(p.mul(0.004)),
    n3 = noise(p.mul(0.017)),
    near = float(1).sub(smoothstep(500, 5000, length(positionWorld.sub(cameraPosition))));
  const wood = mix(rgb('#2f5228'), rgb('#5d8440'), n.mul(0.55).add(n3.mul(0.3)).add(n2.mul(0.25))),
    fall = mix(mix(rgb('#a43c1c'), rgb('#d58a2c'), n), rgb('#49622f'), step(0.7, n3)),
    field = mix(rgb('#8ea04c'), rgb('#b9a75a'), step(0.5, noise(p.mul(0.006)))),
    open = step(0.57, noise(p.mul(0.0021).add(7)))
      .mul(float(1).sub(m.g))
      .mul(float(1).sub(smoothstep(70, 170, positionWorld.y)));
  const mat = std(
    mix(
      snowOn(mix(mix(wood, fall, uFall.mul(0.85)), field, open).mul(mix(float(1), n.mul(0.5).add(0.72), near)), 0.55),
      mix(rgb('#1f4f6b'), rgb('#dfe8ee'), uSnow),
      wet,
    ),
    0.9,
  );
  mat.roughnessNode = mix(float(0.92), mix(float(0.12), float(0.7), uSnow), wet);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  g.add(mesh);
  // cottages with a dock each
  const N = H.cot.length,
    roof = new THREE.BufferGeometry(),
    v = [
      [-5, 3, -4.4],
      [5, 3, -4.4],
      [5, 3, 4.4],
      [-5, 3, 4.4],
      [-5, 6.4, 0],
      [5, 6.4, 0],
    ],
    F = [
      [3, 2, 5],
      [3, 5, 4],
      [1, 0, 4],
      [1, 4, 5],
      [0, 3, 4],
      [2, 1, 5],
    ];
  roof.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      F.flat().flatMap((i) => v[i]),
      3,
    ),
  );
  roof.computeVertexNormals();
  const mk = (q, node, col) => {
    const s = new THREE.InstancedMesh(q, std(node, 0.8), N),
      M = new THREE.Matrix4(),
      R = rng(4),
      C = new THREE.Color();
    H.cot.forEach(([x, z, a], i) => {
      M.makeRotationY(a).setPosition(x, height(x, z) + 0.8, z);
      s.setMatrixAt(i, M);
      s.setColorAt(i, C.set(col[(R() * col.length) | 0]));
    });
    s.castShadow = s.receiveShadow = true;
    s.frustumCulled = false;
    g.add(s);
  };
  mk(new THREE.BoxGeometry(8.6, 5, 7).translate(0, 0.5, 0), vec3(1), [
    '#8a5a36',
    '#a33a2a',
    '#e9e0cc',
    '#3f5f55',
    '#6d4a30',
  ]);
  mk(roof, snowOn(vec3(1)), ['#3b4046', '#5b3a2c', '#2f4a40']);
  mk(new THREE.BoxGeometry(2, 0.3, 24).translate(0, 0.1, 24), snowOn(vec3(1)), ['#a98c66', '#94794f']);
  mk(new THREE.BoxGeometry(6, 0.15, 3).translate(0, 2.3, 5), vec3(1), ['#b08d62']);
  mk(new THREE.BoxGeometry(6.4, 1.3, 0.1).translate(0, 1.6, 3.55), vec3(1), ['#ffe0a0', '#26323a']);
  const t = new Uint16Array(await gunzip(H.trees)),
    cells = new Map(),
    R = rng(12);
  for (let i = 0; i < t.length; i += 2) {
    const x = t[i] + X0,
      z = t[i + 1] + Z0,
      q = Math.floor(x / 1000) * 4096 + Math.floor(z / 1000);
    let a = cells.get(q);
    if (!a)
      cells.set(q, (a = { l: [], y: [], x: Math.floor(x / 1000) * 1000 + 500, z: Math.floor(z / 1000) * 1000 + 500 }));
    a.l.push(x, z, 0.8 + R() * 0.55, 2 + R() * 0.99);
    a.y.push(height(x, z) - 0.4);
  }
  const parts = [...cells.values()].map((q) => {
    const o = treeInstances(q.l, q.y, q.x, q.z, 760, height(q.x, q.z));
    g.add(...o);
    return { ...q, o };
  });
  g.userData = {
    height,
    count: t.length / 2,
    update(cam) {
      for (const q of parts) {
        const d = Math.hypot(q.x - cam.x, q.z - cam.z, cam.y - height(q.x, q.z));
        q.o[0].visible = d < 1500;
        q.o[1].visible = d >= 1500 && d < 9000;
      }
    },
  };
  return g;
}
