import {
  attribute,
  cameraPosition,
  Fn,
  float,
  floor,
  length,
  max,
  mix,
  normalize,
  positionWorld,
  smoothstep,
  sqrt,
  step,
  transformNormalToView,
  varying,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { pastRavine } from '../core/locks.js';
import { PATH } from '../core/shore.js';
import { STREET } from '../core/valley.js';
import { limestone, makeLedges, stoneMaterial } from './cliffs.js';
import { packed, unpacked } from './shallows.js';
import { hash, noise, rgb } from './tsl.js';
import { uFall, uSnow, uSpring } from './uniforms.js';

const CHUNK = 6;
const REGION = 4;
const LEVELS = [1, 2, 4];
const NEAR = [900, 2600];
const FAR = 5200;
const WASHED = 1;
const UNDER = -0.25;
const APRON = 2;
const LAP = 0.05;
const GREEN = 26;
const [COARSE, FINE] = [1, 2];
const MASKS = [FINE, FINE, COARSE];

const wander = (x, z) => [
  17 * Math.sin(x * 0.021 + z * 0.013) + 8 * Math.sin(z * 0.057 + x * 0.031),
  17 * Math.sin(z * 0.019 - x * 0.015) + 8 * Math.sin(x * 0.061 - z * 0.027),
];

function bankMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
  const a = attribute('ground', 'vec4');
  const b = attribute('slope', 'vec4');
  const s = attribute('shore', 'vec4');
  const n = varying(vec3(b.x, sqrt(max(float(1).sub(b.x.mul(b.x)).sub(b.y.mul(b.y)), 0.0001)), b.y));
  const [cliff, quay, beach, meadow] = ['x', 'y', 'z', 'w'].map((k) => varying(a[k]));
  const [forest, bare] = ['z', 'w'].map((k) => varying(b[k]));
  const shore = unpacked(varying(s.x)).toVar();
  const rise = varying(s.y).mul(25.5);
  const paved = varying(s.z);
  const xz = positionWorld.xz;
  const y = positionWorld.y;
  const away = length(positionWorld.sub(cameraPosition));
  const near = float(1).sub(smoothstep(160, 900, away));
  m.normalNode = transformNormalToView(normalize(n));
  m.maskNode = varying(attribute('keep', 'float'))
    .greaterThan(0)
    .and(unpacked(varying(s.x)).greaterThan(-WASHED));

  const n1 = noise(xz.mul(0.013)).toVar();
  const n2 = noise(xz.mul(0.11)).toVar();
  const n3 = noise(xz.mul(0.85)).toVar();
  const steep = smoothstep(0.93, 0.78, n.y.add(n2.sub(0.5).mul(0.16)));

  m.colorNode = Fn(() => {
    const grass = mix(mix(rgb('#5c8439'), rgb('#83a14b'), n1), rgb('#9a8a45'), uFall.mul(0.5))
      .mul(n2.mul(0.34).add(0.74))
      .mul(n3.mul(0.3).mul(near).add(0.88));
    const drift = smoothstep(0.52, 0.76, noise(xz.mul(0.06).add(17)));
    const bloom = mix(mix(rgb('#e8c23c'), rgb('#f3efe4'), step(0.5, n1)), rgb('#8f6bb0'), step(0.66, n2));
    const close = float(1).sub(smoothstep(25, 90, away));
    const petals = mix(float(0.1), smoothstep(0.78, 0.84, noise(xz.mul(8.5))), close)
      .mul(drift)
      .mul(near);
    const flowers = mix(grass, bloom, petals.mul(float(1).sub(uFall.mul(0.6))).mul(uSpring.mul(0.3).add(0.7)));
    const litter = mix(
      mix(rgb('#5a4a31'), rgb('#7a6a45'), n3),
      mix(rgb('#b5602a'), rgb('#cf9a3c'), n2),
      uFall.mul(0.8),
    );
    const moss = mix(litter, rgb('#4d6b2f'), smoothstep(0.35, 0.7, n2).mul(float(0.75).sub(uFall.mul(0.5))));
    const wood = moss.mul(n1.mul(0.35).add(0.72));
    const sand = mix(rgb('#dccba2'), rgb('#efe2c2'), n2).mul(n3.mul(0.14).mul(near).add(0.91));
    const rock = limestone(xz, y, n.xz, away).toVar();
    const ledge = mix(rock, mix(grass, wood, 0.4), smoothstep(0.86, 0.97, n.y).mul(smoothstep(0.3, 0.55, n2)));
    const turf = mix(
      grass.mul(vec3(1.12, 1.02, 0.86)),
      rock.mul(1.08),
      smoothstep(0.46, 0.6, n1.mul(0.5).add(n2.mul(0.5))),
    );

    const out = mix(grass, ledge, cliff).toVar();
    out.assign(mix(out, mix(grass, rock, steep.mul(0.5)), quay));
    out.assign(mix(out, sand, beach));
    out.assign(mix(out, mix(flowers, wood, steep.mul(0.5)), meadow));
    out.assign(mix(out, mix(wood, rock, smoothstep(0.55, 0.75, n2).mul(steep)), forest));
    out.assign(mix(out, turf, bare));

    const shingle = mix(rgb('#8d8878'), rgb('#b9b19d'), hash(floor(xz.mul(1.6)))).mul(n3.mul(0.4).add(0.7));
    const edge = smoothstep(1.5, 0.35, rise.add(n2.sub(0.5).mul(1.2))).mul(smoothstep(9, 4, shore));
    out.assign(mix(out, shingle, edge.mul(float(1).sub(beach)).mul(0.85)));
    const lane = smoothstep(PATH.half, PATH.half - 0.35, shore.sub(PATH.off).abs()).mul(smoothstep(0.55, 0.8, paved));
    const gravel = mix(rgb('#a79a83'), rgb('#c3b69c'), n3).mul(n2.mul(0.2).add(0.88));
    out.assign(mix(out, gravel, lane.mul(0.95)));
    const wet = smoothstep(0.7, 0.12, rise.add(n2.sub(0.5).mul(0.3)));
    out.mulAssign(float(1).sub(wet.mul(0.42)));

    const snow = smoothstep(0.62, 0.86, n.y.add(n2.sub(0.5).mul(0.14))).mul(float(1).sub(wet));
    return mix(out, vec3(0.86, 0.9, 0.96), uSnow.mul(snow).mul(0.96));
  })();
  m.roughnessNode = mix(float(0.95), float(0.35), smoothstep(0.5, 0.1, rise).mul(float(1).sub(uSnow)));
  return m;
}

function tileFaces(side, step, fine, shown, mask, put) {
  const row = side + 1;
  const at = (i, j) => j * row + i;
  for (let j = 0; j < side; j += step)
    for (let i = 0; i < side; i += step) {
      let seen = false;
      for (let q = 0; q < step && !seen; q++)
        for (let p = 0; p < step && !seen; p++) seen = (shown[(j + q) * side + i + p] & mask) > 0;
      if (!seen) continue;
      const [top, right, bottom, left] = [j === 0, i + step === side, j + step === side, i === 0].map(
        (e, k) => e && fine[k],
      );
      if (step === 1 || !(top || right || bottom || left)) {
        const [a, b, c, d] = [at(i, j), at(i, j + step), at(i + step, j + step), at(i + step, j)];
        put(a, b, c);
        put(a, c, d);
        continue;
      }
      const rim = [];
      for (let k = 0; k < step; k += left ? 1 : step) rim.push(at(i, j + k));
      for (let k = 0; k < step; k += bottom ? 1 : step) rim.push(at(i + k, j + step));
      for (let k = step; k > 0; k -= right ? 1 : step) rim.push(at(i + step, j + k));
      for (let k = step; k > 0; k -= top ? 1 : step) rim.push(at(i + k, j));
      const middle = at(i + step / 2, j + step / 2);
      rim.forEach((v, k) => {
        put(middle, v, rim[(k + 1) % rim.length]);
      });
    }
}

function dress(valley, { level, shore }, rock, ring) {
  const { origin, step, side, tiles, heights, kinds, names, tileAt } = valley;
  const row = side + 1;
  const each = row * row;
  const count = tiles.length / 2;
  const ground = new Uint8Array(heights.length * 4);
  const slope = new Int8Array(heights.length * 4);
  const near = new Uint8Array(heights.length * 2);
  const shown = new Uint8Array(count * side * side);
  /** @type {number[][][]} */
  const ledges = Array.from({ length: count }, () => []);
  const slot = { cliff: [ground, 0], quay: [ground, 1], beach: [ground, 2], meadow: [ground, 3] };
  Object.assign(slot, { forest: [slope, 2], bare: [slope, 3] });
  const height = (t, i, j) => {
    if (i >= 0 && j >= 0 && i <= side && j <= side) return heights[(t * row + j) * row + i];
    const column = tiles[t * 2] + Math.floor(i / side);
    const line = tiles[t * 2 + 1] + Math.floor(j / side);
    const next = tileAt(column, line);
    if (next < 0) return Number.NaN;
    return heights[(next * row + ((j + side) % side)) * row + ((i + side) % side)];
  };
  for (let t = 0; t < count; t++) {
    const x0 = origin[0] + tiles[t * 2] * side * step;
    const z0 = origin[1] + tiles[t * 2 + 1] * side * step;
    const from = t * each;
    for (let j = 0; j < row; j++)
      for (let i = 0; i < row; i++) {
        const at = from + j * row + i;
        const h = heights[at];
        const [w, e, n, s] = [height(t, i - 1, j), height(t, i + 1, j), height(t, i, j - 1), height(t, i, j + 1)];
        const dx = ((Number.isNaN(e) ? h : e) - (Number.isNaN(w) ? h : w)) / (2 * step);
        const dz = ((Number.isNaN(s) ? h : s) - (Number.isNaN(n) ? h : n)) / (2 * step);
        const l = Math.hypot(dx, 1, dz);
        slope[at * 4] = (-dx / l) * 127;
        slope[at * 4 + 1] = (-dz / l) * 127;
        const kind = names[kinds[at]];
        if (kind !== 'none') {
          const [u, v] = wander(x0 + i * step, z0 + j * step);
          const [x, z] = [x0 + i * step, z0 + j * step];
          const moved = kind === 'bare' || pastRavine(x, z) < GREEN ? kind : valley.kindAt(x + u, z + v);
          const [array, k] = slot[moved === 'none' || moved === 'bare' ? kind : moved];
          array[at * 4 + k] = array === slope ? 127 : 255;
        }
        near[at * 2] = packed(shore[at]);
        near[at * 2 + 1] = Number.isNaN(level[at]) ? 255 : Math.min(255, Math.max(0, h - level[at]) * 10);
      }
    const at = (i, j) => from + j * row + i;
    const flat = (i, j) => ring[at(i, j)] > APRON;
    const under = (i, j) => shore[at(i, j)] < -WASHED;
    for (let j = 0; j < side; j++)
      for (let i = 0; i < side; i++) {
        const deep = under(i, j) && under(i + 1, j) && under(i, j + 1) && under(i + 1, j + 1);
        const dry = flat(i, j) && flat(i + 1, j) && flat(i, j + 1) && flat(i + 1, j + 1);
        const past = [0, 1].flatMap((u) => [0, 1].map((v) => pastRavine(x0 + (i + u) * step, z0 + (j + v) * step)));
        if (deep || dry || past.every((d) => d <= 0)) continue;
        const [gi, gj] = [tiles[t * 2] * side + i, tiles[t * 2 + 1] * side + j];
        const split = past.some((d) => d <= 0) || rock.near(gi, gj);
        shown[t * side * side + j * side + i] = split ? COARSE : COARSE | FINE;
        if (split) ledges[t].push([i, j]);
      }
  }
  return { ground, slope, near, shown, ledges };
}

export function makeBanks({ valley, open, shores, rock }) {
  const { origin, step, side, tiles, tileAt } = valley;
  const { heights } = open;
  const row = side + 1;
  const each = row * row;
  const looks = dress(valley, shores, rock, open.ring);
  const flat = heights.length;
  const material = bankMaterial();
  const stone = stoneMaterial(attribute('edge', 'float'));
  const group = new THREE.Group();
  const chunks = new Map();
  const regions = new Map();
  for (let t = 0; t < tiles.length / 2; t++) {
    const place = [tiles[t * 2], tiles[t * 2 + 1]].map((v) => Math.floor(v / CHUNK));
    const wide = place.map((v) => Math.floor(v / REGION));
    const key = place.join();
    if (!chunks.has(key)) {
      const chunk = { place, tiles: [] };
      chunks.set(key, chunk);
      if (!regions.has(wide.join())) regions.set(wide.join(), { chunks: [] });
      regions.get(wide.join()).chunks.push(chunk);
    }
    chunks.get(key).tiles.push(t);
  }

  const geometryOf = (vertices) => {
    const g = new THREE.BufferGeometry();
    const n = vertices.length;
    const position = new Float32Array(n * 3);
    const [ground, slope, near] = [new Uint8Array(n * 4), new Int8Array(n * 4), new Uint8Array(n * 4)];
    const keep = new Float32Array(n);
    vertices.forEach((id, k) => {
      const v = id % flat;
      const t = Math.floor(v / each);
      const at = v - t * each;
      position[k * 3] = origin[0] + (tiles[t * 2] * side + (at % row)) * step;
      position[k * 3 + 1] = id < flat ? heights[v] || UNDER : STREET;
      keep[k] = id < flat ? STREET - heights[v] : heights[v] - STREET + LAP;
      position[k * 3 + 2] = origin[1] + (tiles[t * 2 + 1] * side + Math.floor(at / row)) * step;
      for (let c = 0; c < 4; c++) {
        ground[k * 4 + c] = looks.ground[v * 4 + c];
        slope[k * 4 + c] = looks.slope[v * 4 + c];
      }
      near[k * 4] = looks.near[v * 2];
      near[k * 4 + 1] = looks.near[v * 2 + 1];
    });
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('ground', new THREE.BufferAttribute(ground, 4, true));
    g.setAttribute('slope', new THREE.BufferAttribute(slope, 4, true));
    g.setAttribute('shore', new THREE.BufferAttribute(near, 4, true));
    g.setAttribute('keep', new THREE.BufferAttribute(keep, 1));
    g.computeBoundingSphere();
    return g;
  };
  const facesOf = (list, coarse, same, mask = COARSE) => {
    const out = [];
    for (const t of list) {
      const [column, line] = [tiles[t * 2], tiles[t * 2 + 1]];
      const fine = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ].map(([a, b]) => {
        const next = tileAt(column + a, line + b);
        return next >= 0 && !same(column + a, line + b);
      });
      const shown = looks.shown.subarray(t * side * side, (t + 1) * side * side);
      tileFaces(side, coarse, fine, shown, mask, (...corners) => {
        const face = corners.map((c) => t * each + c);
        if (face.some((v) => heights[v] < STREET)) out.push(...face);
        if (face.some((v) => heights[v] > STREET)) out.push(...face.map((v) => v + flat));
      });
    }
    return out;
  };
  const compact = (faces) => {
    const seen = new Map();
    const index = faces.map((v) => {
      if (!seen.has(v)) seen.set(v, seen.size);
      return seen.get(v);
    });
    return { index, vertices: [...seen.keys()] };
  };
  const mesh = (geometry) => {
    const m = new THREE.Mesh(geometry, material);
    m.receiveShadow = true;
    m.visible = false;
    group.add(m);
    return m;
  };

  const look = (t, i, j, u, v) => {
    const at = t * each + j * row + i;
    const mix = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v];
    const corners = [at, at + 1, at + row, at + row + 1];
    const blend = (array, wide, k) => corners.reduce((sum, c, m) => sum + array[c * wide + k] * mix[m], 0);
    return {
      ground: [0, 1, 2, 3].map((k) => blend(looks.ground, 4, k)),
      slope: [0, 1, 2, 3].map((k) => blend(looks.slope, 4, k)),
      shore: [blend(looks.near, 2, 0), blend(looks.near, 2, 1), 255, 0],
    };
  };

  for (const region of regions.values()) {
    const all = region.chunks.flatMap((c) => c.tiles);
    const inside = (place) =>
      region.chunks[0].place.every((v, k) => Math.floor(v / REGION) === Math.floor(place[k] / REGION));
    const far = compact(facesOf(all, 4, (a, b) => inside([a, b].map((v) => Math.floor(v / CHUNK)))));
    region.box = new THREE.Box3();
    if (far.index.length) {
      const g = geometryOf(far.vertices);
      g.setIndex(far.index);
      region.far = mesh(g);
      g.computeBoundingBox();
      region.box.copy(g.boundingBox);
    }
    for (const chunk of region.chunks) {
      const same = (a, b) => Math.floor(a / CHUNK) === chunk.place[0] && Math.floor(b / CHUNK) === chunk.place[1];
      const cells = chunk.tiles.flatMap((t) => looks.ledges[t].map(([i, j]) => [t, i, j]));
      const levels = LEVELS.map((coarse, k) =>
        facesOf(chunk.tiles, k === 1 && cells.length ? 1 : coarse, same, MASKS[k]),
      );
      const { index, vertices } = compact(levels.flat());
      chunk.levels = [];
      if (!index.length) continue;
      const first = geometryOf(vertices);
      first.computeBoundingBox();
      chunk.box = first.boundingBox;
      let start = 0;
      chunk.levels = levels.map((faces, k) => {
        const g = k ? new THREE.BufferGeometry() : first;
        if (k) {
          for (const [name, value] of Object.entries(first.attributes)) g.setAttribute(name, value);
          g.boundingSphere = first.boundingSphere;
        }
        g.setIndex(index.slice(start, start + faces.length));
        start += faces.length;
        return mesh(g);
      });
      chunk.ledges = cells.length ? makeLedges({ valley: open, rock, cells, look, stone, bank: material }) : [];
      for (const m of chunk.ledges) group.add(m);
    }
  }
  const at = new THREE.Vector3();
  group.userData = {
    bank: material,
    chunks: [...chunks.values()].filter((c) => c.box),
    update(cam, density) {
      at.copy(cam);
      for (const region of regions.values()) {
        const far = region.box.distanceToPoint(at) > FAR * density;
        if (region.far) region.far.visible = far;
        for (const chunk of region.chunks) {
          if (!chunk.box) continue;
          const d = far ? 0 : chunk.box.distanceToPoint(at);
          chunk.away = far ? Number.POSITIVE_INFINITY : d;
          const show = far ? -1 : d < NEAR[0] * density ? 0 : d < NEAR[1] * density ? 1 : 2;
          chunk.levels.forEach((m, k) => {
            m.visible = k === show;
          });
          for (const m of chunk.ledges) {
            m.visible = show === 0 || show === 1;
            m.castShadow = m.material === stone && show === 0;
          }
        }
      }
    },
  };
  return group;
}
