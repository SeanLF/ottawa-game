import * as THREE from 'three/webgpu';
import { QUAY, stepsOf } from '../core/quay.js';
import { levelOn } from '../core/river.js';
import { Kit } from './landmarks/kit.js';
import { makeStoneMaterial } from './landmarks/material.js';

const WET = '#5f5d50';
const STONE = '#8f897b';
const CAP = '#a8a293';
const BED = -1.6;
const LIP = 0.07;
const AREA = 3200;
const SEEN = 5200;
const PROFILE = [
  { inland: 0, up: BED, look: WET },
  { inland: 0, up: 0.22, look: STONE },
  { inland: 0, up: QUAY.high + LIP - 0.34, look: CAP },
  { inland: 0, up: QUAY.high + LIP, look: CAP },
  { inland: 0.74, up: QUAY.high + LIP, look: CAP },
  { inland: 0.74, up: QUAY.high - 0.2 },
];
const TREAD = { rise: 0.3, deep: 0.62, many: 5 };

function edges(line) {
  const n = line.length / 2;
  const sides = Array.from({ length: n - 1 }, (_, i) => {
    const [dx, dz] = [line[i * 2 + 2] - line[i * 2], line[i * 2 + 3] - line[i * 2 + 1]];
    const l = Math.hypot(dx, dz);
    return [-dz / l, dx / l];
  });
  return Array.from({ length: n }, (_, i) => {
    const [p, q] = [sides[Math.max(0, i - 1)], sides[Math.min(n - 2, i)]];
    const wide = Math.max(0.5, 1 + p[0] * q[0] + p[1] * q[1]);
    return { x: line[i * 2], z: line[i * 2 + 1], u: (p[0] + q[0]) / wide, v: (p[1] + q[1]) / wide };
  });
}

function wall(kit, { level, line }) {
  const at = edges(line).map(({ x, z, u, v }) => {
    const y = levelOn(level, x, z);
    return PROFILE.map(({ inland, up }) => [x + u * inland, y + up, z + v * inland]);
  });
  for (let k = 0; k + 1 < PROFILE.length; k++) {
    kit.use('ashlar', PROFILE[k].look);
    for (let i = 1; i < at.length; i++) kit.quad(at[i - 1][k], at[i - 1][k + 1], at[i][k + 1], at[i][k]);
  }
  kit.use('ashlar', STONE);
  const [first, last] = [at[0], at[at.length - 1]];
  const foot = (p) => [p[4][0], p[0][1], p[4][2]];
  kit.quad(first[0], foot(first), first[4], first[3]);
  kit.quad(last[0], last[3], last[4], foot(last));
}

function steps(kit, { level, x, z, dx, dz, wide }) {
  const y = levelOn(level, x, z);
  for (let k = 0; k < TREAD.many; k++) {
    const out = TREAD.deep * (k + 0.5) - 0.1;
    const top = y + QUAY.high - TREAD.rise * (k + 1);
    kit.use('ashlar', top < y + 0.2 ? WET : CAP);
    kit.box(x + dz * out, z - dx * out, wide, TREAD.deep + 0.2, y + BED, top, [dx, dz]);
  }
}

export function makeQuays(walls) {
  const areas = new Map();
  const kitAt = (x, z) => {
    const key = [x, z].map((v) => Math.floor(v / AREA)).join();
    if (!areas.has(key)) {
      const kit = new Kit();
      kit.unlit = true;
      areas.set(key, kit.stand({ x: 0, z: 0, turn: 0 }, 0.31));
    }
    return areas.get(key);
  };
  for (const w of walls) wall(kitAt(w.line[0], w.line[1]), w);
  for (const s of stepsOf(walls)) steps(kitAt(s.x, s.z), s);
  const material = makeStoneMaterial();
  const group = new THREE.Group();
  for (const kit of areas.values()) {
    const m = new THREE.Mesh(kit.geometry(), material);
    m.receiveShadow = true;
    group.add(m);
  }
  group.userData.update = (cam) => {
    for (const m of group.children) {
      const { center, radius } = m.geometry.boundingSphere;
      m.visible = cam.distanceTo(center) - radius < SEEN;
    }
  };
  return group;
}
