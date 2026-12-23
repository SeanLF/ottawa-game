import * as THREE from 'three/webgpu';
import {
  APPROACH,
  BESIDE,
  chamberWater,
  coping,
  gateAt,
  inLocks,
  LOCKS,
  lockGround,
  MITRE,
  poolLevel,
  STORE,
  towpath,
} from '../core/locks.js';
import { STREET, valleyOf } from '../core/valley.js';
import { Kit } from './landmarks/kit.js';
import { makeStoneMaterial } from './landmarks/material.js';
import { packed } from './shallows.js';

const { count, half, wall, terrace, basin, landing, stairs, store } = LOCKS;
const STONE = '#a7a294';
const CAP = '#bdb7a6';
const PATH = '#b7a98a';
const GATE = '#5b4430';
const PLANK = '#9a7a50';
const IRON = '#25282c';
const WHITE = '#e9e4d6';
const LANE = 9.8;
const CHEEK = 6.7;
const RISERS = 17;
const EDGE = 2.3;
const EVERY = 2;
const LAP = 1.2;
const PIECE = 3;

function gate(kit, k) {
  const at = gateAt(k);
  const top = coping(k - 1) + 0.12;
  const sill = poolLevel(k) - 1.7;
  for (const side of [-1, 1]) {
    const l = Math.hypot(half, MITRE);
    const along = [-MITRE / l, (-side * half) / l];
    const [u, w] = [at - MITRE / 2, (side * half) / 2];
    const across = [-along[1] * side, along[0] * side];
    kit.use('wood', GATE).box(u, w, l, 0.34, sill, top, along);
    for (let y = sill + 0.35; y < top; y += 0.82)
      kit.box(u - across[0] * -0.26, w - across[1] * -0.26, l - 0.3, 0.3, y, y + 0.3, along);
    kit.box(at, side * (half - 0.12), 0.5, 0.5, sill, top + 0.1);
    kit.use('wood', PLANK).box(u, w, l + 0.4, 0.95, top, top + 0.1, along);
    const rail = [-0.5, 0.5].map((s) => [u + along[0] * l * s, w + along[1] * l * s]);
    kit.use('plain', WHITE);
    for (const y of [0.55, 1.05])
      kit.tube(
        rail.map(([p, q]) => [p, top + y, q]),
        0.035,
        4,
      );
    for (const s of [-0.5, -0.17, 0.17, 0.5]) {
      const p = [u + along[0] * l * s, w + along[1] * l * s];
      kit.tube(
        [
          [p[0], top, p[1]],
          [p[0], top + 1.05, p[1]],
        ],
        0.035,
        4,
      );
    }
    kit.use('plain', IRON);
    for (const t of [at - 4.6, at + 1.2]) {
      const y = towpath(t) + 0.12;
      kit.box(t, side * (half + 1.3), 0.3, 1.1, y, y + 0.85);
      kit.box(t, side * (half + 1.3), 0.9, 0.24, y + 0.35, y + 0.6);
      kit.tube(
        [
          [t, y + 0.7, side * (half + 0.55)],
          [t, y + 0.7, side * (half + 2.05)],
        ],
        0.05,
        5,
      );
      kit.tube(
        [
          [t, y + 0.7, side * (half + 2.05)],
          [t + 0.32, y + 0.95, side * (half + 2.05)],
        ],
        0.04,
        4,
      );
    }
  }
}

function chamber(kit, k) {
  const from = k < 0 ? basin : gateAt(k) + (k ? landing : -2);
  const to = k < 0 ? gateAt(0) : gateAt(k + 1) + landing;
  const top = coping(k);
  const floor = poolLevel(k + 1) - 2.4;
  const middle = (from + to) / 2;
  const long = to - from;
  for (const side of [-1, 1]) {
    kit.use('ashlar', STONE).box(middle, side * (half + wall / 2), long, wall, floor, top - 0.02);
    kit.use('ashlar', CAP).box(middle, side * (half + 0.72), long + 0.06, 1.5, top - 0.36, top + 0.1);
    kit.use('ashlar', PATH).box(middle, side * (half + 2.85), long, 2.7, top - 0.6, top + 0.02);
    kit
      .use('ashlar', STONE)
      .box(
        to - 0.35,
        side * ((half + wall + LANE - 1.6) / 2 + 0.55),
        0.7,
        LANE - 1.6 - half - wall + 1.1,
        top - 3.4,
        top + 0.1,
      );
    kit.box(to - 0.35, side * (terrace - 1), 0.7, 4.6, top - 3.4, top + 0.1);
  }
  if (k < 0) return;
  kit.use('ashlar', STONE).box(gateAt(k) - 0.4, 0, 4.2, half * 2, floor, poolLevel(k) - 1.7);
  for (const side of [-1, 1])
    for (let t = from + 6; t < to - 5; t += 9) {
      kit.use('plain', IRON).lathe(
        t,
        side * (half + 1.05),
        [
          [0.17, top + 0.08],
          [0.14, top + 0.5],
          [0.2, top + 0.58],
          [0, top + 0.66],
        ],
        7,
      );
      kit.box(t + 3, side * (half - 0.05), 0.14, 0.14, chamberWater(k) - 0.4, top + 0.1);
      kit.box(t + 3.5, side * (half - 0.05), 0.14, 0.14, chamberWater(k) - 0.4, top + 0.1);
      for (let y = chamberWater(k); y < top; y += 0.36) kit.box(t + 3.25, side * (half - 0.06), 0.5, 0.09, y, y + 0.08);
    }
}

function flight(kit, k) {
  const [high, low] = [towpath(gateAt(k)), towpath(gateAt(k) + landing + stairs)];
  const rise = (high - low) / RISERS;
  const going = stairs / RISERS;
  for (const side of [-1, 1]) {
    kit.use('ashlar', CAP);
    for (let i = 0; i < RISERS; i++) {
      const y = high - rise * i;
      const t = gateAt(k) + landing + going * (i + 0.5);
      kit.box(t, side * LANE, going + 0.02, 3, y - 0.7, y + 0.03);
      kit.box(t, side * CHEEK, going + 0.02, 0.6, low - 0.5, y + 0.2);
    }
    for (const edge of [-1.65, 1.65]) {
      const w = side * LANE + edge;
      const [t0, t1] = [gateAt(k) + landing, gateAt(k) + landing + stairs];
      kit.use('plain', IRON).tube(
        [
          [t0 - 0.6, high + 1, w],
          [t0, high + 1, w],
          [t1, low + 1, w],
          [t1 + 0.6, low + 1, w],
        ],
        0.04,
        4,
      );
      for (const s of [0, 0.33, 0.66, 1]) {
        const [t, y] = [t0 + (t1 - t0) * s, high + (low - high) * s];
        kit.tube(
          [
            [t, y - 0.3, w],
            [t, y + 1, w],
          ],
          0.035,
          4,
        );
      }
    }
  }
}

function retain(kit, along, t, a, long, deep, low, high) {
  const [l, d] = along ? [long, deep] : [deep, long];
  kit.use('rubble', STONE).box(t, a, l, d, low, high);
  kit.use('ashlar', CAP).box(t, a, l + 0.12, d + 0.12, high, high + 0.16);
}

function yard(kit, ground) {
  const { from, to, back, thick, bench, behind } = store;
  const long = to - from;
  const deep = -back - terrace;
  kit.use('ashlar', PATH).box((from + to) / 2, back + deep / 2, long, deep, STORE - 1.2, STORE + 0.05);
  const across = Math.ceil(deep / PIECE);
  for (const [face, out] of [
    [from, -1],
    [to, 1],
  ])
    for (let i = 0; i < across; i++) {
      const [a, l] = [-terrace - (deep * (i + 0.5)) / across, deep / across];
      const beside = [-0.5, 0, 0.5].map((u) => ground(face + out * (thick + 0.4), a + u * l));
      const high = Math.max(...beside, STORE) + 0.45;
      retain(kit, false, face + (out * thick) / 2, a, l, thick, Math.min(...beside, STORE) - 1, high);
    }
  const pieces = Math.ceil((long + thick * 2) / PIECE);
  for (let i = 0; i < pieces; i++) {
    const l = (long + thick * 2) / pieces;
    retain(kit, true, from - thick + l * (i + 0.5), back - thick / 2, l, thick, STORE - 1, STORE + store.retain + 0.3);
  }
  for (let t = from - 9; t < to + 9; t += PIECE) {
    const spots = [0, 0.5, 1].map((u) => t + u * PIECE);
    const low = Math.min(...spots.map((u) => ground(u, bench + 0.2)));
    const high = Math.max(...spots.map((u) => ground(u, behind - 0.3)));
    if (high - low > 0.5)
      retain(kit, true, t + PIECE / 2, (bench + behind) / 2, PIECE, bench - behind, low - 1, high + 0.8);
  }
}

function portal(kit) {
  const top = 1.15;
  const steps = 10;
  kit.use('ashlar', STONE);
  for (const side of [-1, 1]) kit.box(basin, side * (half + 5), 1.4, 10, -4, top);
  for (let i = 0; i < steps; i++) {
    const w = ((i + 0.5) / steps - 0.5) * half * 2;
    const crown = -0.75 + 0.7 * Math.sqrt(1 - ((w / half) * 0.94) ** 2);
    kit.box(basin, w, 1.4, (half * 2) / steps + 0.02, crown, top);
  }
  kit.use('ashlar', CAP).box(basin, 0, 1.8, half * 2 + 20, top, top + 0.28);
  kit.use('plain', '#14161a').box(basin - 1.2, 0, 1, half * 2, -4, -0.1);
}

function mouth(kit) {
  const from = gateAt(count) + landing;
  const top = -21.7;
  for (const side of [-1, 1]) {
    kit.use('ashlar', STONE).box((from + APPROACH) / 2, side * (half + wall / 2), APPROACH - from, wall, -28, top);
    kit
      .use('ashlar', CAP)
      .box((from + APPROACH) / 2, side * (half + wall / 2), APPROACH - from + 0.4, wall + 0.3, top, top + 0.24);
    kit.use('plain', IRON);
    for (const t of [from + 5, APPROACH - 1.2])
      kit.lathe(
        t,
        side * (half + 1),
        [
          [0.24, top + 0.2],
          [0.2, top + 0.7],
          [0.28, top + 0.8],
          [0, top + 0.9],
        ],
        8,
      );
  }
}

const SIDES = [
  ...[6.4, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28.5, 31, 33],
  ...[-store.back - 0.03, -store.back + store.thick, -store.bench - 0.03, -store.behind],
  ...[41, 44, 47, BESIDE, BESIDE + LAP, BESIDE + 5],
];
const ROWS = [
  ...Array.from({ length: Math.floor((APPROACH - basin) / EVERY) + 1 }, (_, i) => basin + i * EVERY),
  ...[store.from - store.thick, store.from - 0.03, store.to + 0.03, store.to + store.thick],
  ...[APPROACH + LAP, APPROACH + 5],
].sort((a, b) => a - b);

function slopes(open, shores, material) {
  const wide = SIDES.length;
  const [position, keep, ground, slope, shore, index] = [[], [], [], [], [], []];
  const shoreAt = valleyOf({ ...open, heights: shores.shore }).heightAt;
  const height = (t, a) => {
    const y = lockGround(t, a, open.heightAt(...inLocks(t, a)));
    const past = Math.max(Math.abs(a) - BESIDE, t - APPROACH);
    return y - (past > -3 ? 0.05 : 0) - Math.max(0, past - LAP) * 0.8;
  };
  const [ux, uz] = inLocks(1, 0).map((v, q) => v - (q ? LOCKS.z : LOCKS.x));
  for (const side of [-1, 1])
    ROWS.forEach((t, i) => {
      SIDES.forEach((away, k) => {
        const a = side * away;
        const [x, z] = inLocks(t, a);
        const y = height(t, a);
        position.push(x, y, z, x, STREET, z);
        keep.push(STREET - y, y - STREET + 0.05);
        const e = 0.8;
        const [dt, da] = [
          (height(t + e, a) - height(t - e, a)) / (2 * e),
          (height(t, a + e) - height(t, a - e)) / (2 * e),
        ];
        const l = Math.hypot(dt, da, 1);
        const lean = [(-(dt * ux - da * uz) / l) * 127, (-(dt * uz + da * ux) / l) * 127, 0, 0];
        const kind = [0, 0, away < 9 ? 90 : 0, away > 18 ? 255 : 0];
        slope.push(...lean, ...lean);
        ground.push(...kind, ...kind);
        const near = t > gateAt(count) - 20 ? [shoreAt(x, z), y - chamberWater(count)] : [99, 99];
        const beside = [packed(near[0]), Math.max(0, Math.min(255, near[1] * 10)), 255, 0];
        shore.push(...beside, ...beside);
        if (!i || !k) return;
        const o = keep.length - 2;
        const [p, q, r, s] = [o - wide * 2 - 2, o - wide * 2, o, o - 2];
        const faces = side < 0 ? [p, r, q, p, s, r] : [p, q, r, p, r, s];
        const rises = [p, q, r, s].map((v) => position[v * 3 + 1]);
        if (rises.some((h) => h < STREET)) index.push(...faces);
        if (rises.some((h) => h > STREET)) index.push(...faces.map((v) => v + 1));
      });
    });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('keep', new THREE.Float32BufferAttribute(keep, 1));
  g.setAttribute('ground', new THREE.BufferAttribute(new Uint8Array(ground), 4, true));
  g.setAttribute('slope', new THREE.BufferAttribute(new Int8Array(slope), 4, true));
  g.setAttribute('shore', new THREE.BufferAttribute(new Uint8Array(shore), 4, true));
  g.setIndex(index);
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}

function railing(kit, land, paths) {
  kit.use('plain', IRON);
  for (const path of paths) {
    const rail = path.map(([x, z], i) => {
      const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const n = [(b[1] - a[1]) / l, (a[0] - b[0]) / l];
      const [p, q] = [1, -1].map((s) => [x + n[0] * s * EDGE, z + n[1] * s * EDGE]);
      const low = land.heightAt(...p) < land.heightAt(...q) ? p : q;
      return [low[0], land.heightAt(...low), low[1]];
    });
    const smooth = rail.map((p, i) => {
      const near = rail.slice(Math.max(0, i - 2), i + 3);
      return p.map((_, k) => near.reduce((sum, q) => sum + q[k], 0) / near.length);
    });
    for (const up of [0.62, 1.08])
      kit.tube(
        smooth.map(([x, y, z]) => [x, y + up, z]),
        0.045,
        4,
      );
    for (const [x, y, z] of smooth)
      kit.tube(
        [
          [x, y - 0.4, z],
          [x, y + 1.1, z],
        ],
        0.05,
        4,
      );
  }
}

export function makeLocks({ open, shores, bank, land, paths }) {
  const kit = new Kit();
  kit.unlit = true;
  kit.stand(LOCKS, 0.42);
  portal(kit);
  for (let k = -1; k < count; k++) chamber(kit, k);
  for (let k = 0; k <= count; k++) gate(kit, k);
  for (let k = 1; k <= count; k++) flight(kit, k);
  yard(kit, (t, a) => land.heightAt(...inLocks(t, a)));
  mouth(kit);
  railing(kit.stand({ x: 0, z: 0, turn: 0 }, 0.42), land, paths);
  const stone = new THREE.Mesh(kit.geometry(), makeStoneMaterial());
  stone.castShadow = stone.receiveShadow = true;
  const group = new THREE.Group();
  group.add(stone, slopes(open, shores, bank));
  return group;
}
