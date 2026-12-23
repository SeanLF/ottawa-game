import {
  cameraPosition,
  Fn,
  float,
  floor,
  fract,
  length,
  max,
  mix,
  normalWorldGeometry,
  positionWorld,
  select,
  smoothstep,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { broken, LEDGES } from '../core/cliffs.js';
import { hash, noise, rgb } from './tsl.js';
import { uFall, uSnow } from './uniforms.js';

const FINER = 3;
const HIGHEST = -1.1;
const LOWEST = -22;
const FLUSH = -0.02;
const SUNK = -0.25;

export const limestone = Fn(([p, y, n, away]) => {
  const near = float(1)
    .sub(smoothstep(220, 1300, away))
    .toVar();
  const along = select(n.x.abs().greaterThan(n.y.abs()), p.y, p.x).toVar();
  const h = y.add(noise(p.mul(0.011)).mul(1.6)).toVar();
  const thin = h.div(0.46);
  const tone = hash(vec2(floor(h.div(1.7)), 3))
    .mul(0.5)
    .add(hash(vec2(floor(thin), 9)).mul(0.5));
  const patch = noise(vec2(along.mul(0.16), y.mul(0.5))).toVar();
  const grain = noise(vec2(along.mul(2.3), y.mul(5))).toVar();
  const out = mix(rgb('#77746b'), rgb('#b5afa0'), tone.mul(0.55).add(patch.mul(0.45))).toVar();
  out.mulAssign(grain.sub(0.5).mul(near).mul(0.3).add(1));
  const seam = smoothstep(0.14, 0, fract(thin)).mul(
    hash(vec2(floor(thin), 21))
      .mul(0.6)
      .add(0.2),
  );
  const row = hash(vec2(floor(h.div(1.7)), 5));
  const split = along
    .add(noise(vec2(along.mul(0.35), h.mul(0.9))).mul(2.2))
    .div(row.mul(4.5).add(3.4))
    .add(row.mul(9));
  const cracked = smoothstep(0.4, 0.75, hash(vec2(floor(split), row.mul(50))));
  const joint = smoothstep(0.035, 0, fract(split).sub(0.03).abs()).mul(cracked);
  out.mulAssign(float(1).sub(max(seam, joint.mul(0.75)).mul(near).mul(0.62)));
  const damp = smoothstep(0.55, 0.78, noise(vec2(along.mul(0.19), y.mul(0.03).add(4))));
  out.mulAssign(mix(vec3(1), vec3(0.5, 0.49, 0.46), damp.mul(0.8)));
  const rust = smoothstep(0.6, 0.85, noise(vec2(along.mul(0.12).add(70), y.mul(0.05))));
  out.assign(mix(out, rgb('#8f7450'), rust.mul(0.3)));
  const lichen = smoothstep(0.68, 0.84, noise(vec2(along.mul(0.8).add(9), y.mul(1.1))));
  return mix(out, rgb('#c9c6b4'), lichen.mul(0.35).mul(near));
});

export function stoneMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.94 });
  const n = normalWorldGeometry;
  const p = positionWorld;
  const away = length(p.sub(cameraPosition));
  m.colorNode = Fn(() => {
    const rock = limestone(p.xz, p.y, n.xz, away);
    const n2 = noise(p.xz.mul(0.42));
    const fine = noise(p.xz.mul(3.1));
    const needles = mix(rgb('#6d5f45'), rgb('#8b7d5c'), fine);
    const green = mix(mix(rgb('#4f7234'), rgb('#7b9648'), fine), rgb('#a0793a'), uFall.mul(0.55));
    const soil = mix(mix(rock.mul(1.1), needles, 0.5), green, smoothstep(0.36, 0.62, n2));
    const out = mix(rock, soil, smoothstep(0.55, 0.85, n.y));
    return mix(out, vec3(0.86, 0.9, 0.96), uSnow.mul(smoothstep(0.5, 0.8, n.y)).mul(0.95));
  })();
  return m;
}

const between = (a, b, level) => {
  const t = (level - a.h) / (b.h - a.h);
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, h: level, id: -1, from: [a, b, t] };
};

function cut(polygon, level, above) {
  const out = [];
  polygon.forEach((b, i) => {
    const a = polygon[(i + polygon.length - 1) % polygon.length];
    const [ka, kb] = [a.h >= level === above, b.h >= level === above];
    if (ka !== kb) out.push(between(a, b, level));
    if (kb) out.push(b);
  });
  return out;
}

class Ledges {
  position = [];
  normal = [];

  face(points, n) {
    for (let i = 2; i < points.length; i++)
      for (const p of [points[0], points[i - 1], points[i]]) {
        this.position.push(...p);
        this.normal.push(n[0] * 127, n[1] * 127, n[2] * 127, 0);
      }
  }

  slice(triangle) {
    const heights = triangle.map((p) => p.h);
    const [low, high] = [Math.min(...heights), Math.max(...heights)];
    if (high < LEDGES[0].edge || low > HIGHEST) return;
    LEDGES.forEach(({ low: under, top, edge }, k) => {
      const next = LEDGES[k + 1]?.edge ?? HIGHEST;
      if (high < edge || low >= next) return;
      const above = low >= edge ? triangle : cut(triangle, edge, true);
      const tread = high < next ? above : cut(above, next, false);
      if (tread.length > 2)
        this.face(
          tread.map(({ x, z }) => [x, top, z]),
          [0, 1, 0],
        );
      if (low >= edge) return;
      const rim = above.filter((p) => p.h === edge);
      if (rim.length !== 2) return;
      const [a, b] = rim;
      const inner = above.find((p) => p.h > edge) ?? a;
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      let [nx, nz] = [(b.z - a.z) / l, -(b.x - a.x) / l];
      const turned = nx * (inner.x - a.x) + nz * (inner.z - a.z) > 0;
      if (turned) [nx, nz] = [-nx, -nz];
      const [p, q] = turned ? [a, b] : [b, a];
      const foot = k ? under : LOWEST - 0.8;
      this.face(
        [
          [p.x, foot, p.z],
          [q.x, foot, q.z],
          [q.x, top, q.z],
          [p.x, top, p.z],
        ],
        [nx, 0, nz],
      );
    });
  }

  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.normal), 4, true));
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

class Turf {
  position = [];
  looks = { ground: [], slope: [], shore: [] };
  index = [];
  ids = new Map();

  put(p) {
    if (p.id >= 0 && this.ids.has(p.id)) return this.ids.get(p.id);
    const at = this.position.length / 3;
    this.position.push(p.x, p.h > FLUSH ? SUNK : p.h, p.z);
    const look = lookOf(p);
    for (const name of Object.keys(this.looks)) this.looks[name].push(...look[name]);
    if (p.id >= 0) this.ids.set(p.id, at);
    return at;
  }

  face(polygon) {
    const at = polygon.map((p) => this.put(p));
    for (let i = 2; i < at.length; i++) this.index.push(at[0], at[i - 1], at[i]);
  }

  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('ground', new THREE.BufferAttribute(new Uint8Array(this.looks.ground), 4, true));
    g.setAttribute('slope', new THREE.BufferAttribute(new Int8Array(this.looks.slope), 4, true));
    g.setAttribute('shore', new THREE.BufferAttribute(new Uint8Array(this.looks.shore), 4, true));
    g.setIndex(this.index);
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    return m;
  }
}

const lookOf = (p) => {
  if (p.look) return p.look;
  const [a, b, t] = p.from;
  const [u, v] = [lookOf(a), lookOf(b)];
  p.look = Object.fromEntries(Object.keys(u).map((name) => [name, u[name].map((n, k) => n + (v[name][k] - n) * t)]));
  return p.look;
};

export function makeLedges({ valley, cells, look, stone, bank }) {
  const { step, side, tiles, origin, heights } = valley;
  const row = side + 1;
  const wide = side * FINER + 1;
  const known = new Map();
  const point = (t, i, j) => {
    const id = (t * wide + j) * wide + i;
    const old = known.get(id);
    if (old) return old;
    const [ci, cj] = [i, j].map((k) => Math.min(side - 1, Math.floor(k / FINER)));
    const [u, v] = [i / FINER - ci, j / FINER - cj];
    const at = (t * row + cj) * row + ci;
    const [a, b, c, d] = [heights[at], heights[at + 1], heights[at + row], heights[at + row + 1]];
    const x = origin[0] + (tiles[t * 2] * side + i / FINER) * step;
    const z = origin[1] + (tiles[t * 2 + 1] * side + j / FINER) * step;
    const h = broken(x, z, (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v);
    const p = { id, x, z, h, look: look(t, ci, cj, u, v) };
    known.set(id, p);
    return p;
  };
  const [ledges, turf] = [new Ledges(), new Turf()];
  for (const [t, ci, cj] of cells)
    for (let j = cj * FINER; j < (cj + 1) * FINER; j++)
      for (let i = ci * FINER; i < (ci + 1) * FINER; i++) {
        const [a, b, c, d] = [point(t, i, j), point(t, i, j + 1), point(t, i + 1, j + 1), point(t, i + 1, j)];
        const other = (i + j) % 2;
        for (const triangle of other
          ? [
              [a, b, d],
              [b, c, d],
            ]
          : [
              [a, b, c],
              [a, c, d],
            ]) {
          ledges.slice(triangle);
          const [foot, rim] = [cut(triangle, LEDGES[0].edge, false), cut(triangle, HIGHEST, true)];
          if (foot.length > 2) turf.face(foot);
          if (rim.length > 2) turf.face(rim);
        }
      }
  return [ledges.mesh(stone), turf.mesh(bank)];
}
