import { instancedBufferAttribute, length, sin, smoothstep, time, uv, vec2, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { poolOf } from '../core/foam.js';
import { inPolygons, rng } from '../core/geom.js';
import { KEEP } from '../core/ledges.js';
import { lockPools } from '../core/locks.js';
import { stoneMaterial } from './cliffs.js';
import { waterMaterial } from './surface.js';
import { noise } from './tsl.js';

const RAPID = 8;
const POOL = 6;
const STEP = 3;
const MARGIN = { water: 7, land: 14, joint: 3, points: 3 };
const HARBOUR = -1.2;
const ABOVE = { pool: 0.03, curtain: 0.06 };
const HOGS_BACK = { box: [-24, 5884, 232, 5978], way: [-0.91, -0.415] };
const CALM = [0, 0, 0];

class Sheet {
  position = [];
  normal = [];
  white = [];
  run = [];
  index = [];

  point(x, y, z, { n = [0, 1, 0], white = CALM, run = [0, 0] } = {}) {
    this.position.push(x, y, z);
    this.normal.push(...n);
    this.white.push(...white);
    this.run.push(...run);
    return this.position.length / 3 - 1;
  }

  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('white', new THREE.Float32BufferAttribute(this.white, 3));
    g.setAttribute('run', new THREE.Float32BufferAttribute(this.run, 2));
    g.setIndex(this.index);
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    return m;
  }
}

const northOf = (ring, limit) => {
  const out = [];
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [ring[j], ring[j + 1], ring[i], ring[i + 1]];
    if (az >= limit !== bz >= limit) out.push(ax + ((bx - ax) * (limit - az)) / (bz - az), limit);
    if (bz >= limit) out.push(bx, bz);
  }
  return out;
};

function pour(sheet, rings, y) {
  const shape = rings.map((r) =>
    Array.from({ length: r.length / 2 }, (_, i) => new THREE.Vector2(r[i * 2], r[i * 2 + 1])),
  );
  const from = sheet.position.length / 3;
  for (const p of shape.flat()) sheet.point(p.x, y, p.y);
  const all = shape.flat();
  for (const face of THREE.ShapeUtils.triangulateShape(shape[0], shape.slice(1))) {
    const [a, b, c] = face.map((i) => all[i]);
    const up = (b.y - a.y) * (c.x - a.x) - (b.x - a.x) * (c.y - a.y) > 0;
    sheet.index.push(from + face[0], from + face[up ? 1 : 2], from + face[up ? 2 : 1]);
  }
}

function margin(sheet, line, y) {
  const last = line.length - 2;
  for (let i = 0; i < last; i += MARGIN.points * 2) {
    const next = Math.min(last, i + MARGIN.points * 2);
    const [ax, az, bx, bz] = [line[i], line[i + 1], line[next], line[next + 1]];
    const l = Math.hypot(bx - ax, bz - az);
    if (l < 0.01) continue;
    const [dx, dz] = [(bx - ax) / l, (bz - az) / l];
    const [back, on] = [i ? MARGIN.joint : 0, next < last ? MARGIN.joint : 0];
    const at = (x, z, along, out) => sheet.point(x + dx * along + dz * out, y, z + dz * along - dx * out);
    const o = at(ax, az, -back, MARGIN.water);
    at(bx, bz, on, MARGIN.water);
    at(bx, bz, on, -MARGIN.land);
    at(ax, az, -back, -MARGIN.land);
    sheet.index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
}

const CORNERS = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
  [0.5, 0.5],
];
const AROUND = [-1, 0.5, 2].flatMap((a) => [-1, 0.5, 2].map((b) => [a, b]));

function ripple(sheet, box, size, inside, at, spots = CORNERS) {
  const wide = Math.ceil((box[2] - box[0]) / size) + 1;
  const deep = Math.ceil((box[3] - box[1]) / size) + 1;
  const ids = new Int32Array((wide + 1) * (deep + 1)).fill(-1);
  const id = (i, j) => {
    const k = j * (wide + 1) + i;
    if (ids[k] < 0) {
      const [x, z] = [box[0] + i * size, box[1] + j * size];
      const { y, ...look } = at(x, z);
      ids[k] = sheet.point(x, y, z, look);
    }
    return ids[k];
  };
  for (let j = 0; j < deep; j++)
    for (let i = 0; i < wide; i++) {
      const [x, z] = [box[0] + i * size, box[1] + j * size];
      if (!spots.some(([a, b]) => inside(x + a * size, z + b * size))) continue;
      const [a, b, c, d] = [id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j)];
      sheet.index.push(a, b, c, a, c, d);
    }
}

const smooth = (a, b, v) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const along = ([dx, dz], x, z) => [z * dx - x * dz, x * dx + z * dz];

function rapid(sheet, { rings, level, box }) {
  const [high, low, x0, z0, x1, z1] = level;
  const l = Math.hypot(x1 - x0, z1 - z0);
  const way = [(x1 - x0) / l, (z1 - z0) / l];
  ripple(
    sheet,
    box.map((v, k) => v + (k < 2 ? -2 : 2) * RAPID),
    RAPID,
    (x, z) => inPolygons([rings], x, z),
    (x, z) => {
      const run = along(way, x - x0, z - z0);
      const t = run[1] / l;
      const y = high + (low - high) * Math.max(0, Math.min(1, t));
      return { y: y + ABOVE.pool, white: [0, 0, smooth(0, 0.12, t) * smooth(1, 0.86, t)], run };
    },
    AROUND,
  );
}

function pool(sheet, fall) {
  const { foot, way, box, foamAt } = poolOf(fall);
  ripple(
    sheet,
    box,
    POOL,
    (x, z) => foamAt(x, z) > 0,
    (x, z) => ({ y: foot + ABOVE.pool, white: [0, foamAt(x, z), 0], run: along(way, x, z) }),
  );
}

function cascade(sheet, river) {
  const { box, way } = HOGS_BACK;
  ripple(sheet, box, STEP, river.inGorge, (x, z) => {
    const y = river.cascadeAt(x, z);
    const drop = Math.hypot(river.cascadeAt(x + 2, z) - y, river.cascadeAt(x, z + 2) - y) / 2;
    return { y: y + ABOVE.pool, white: [0, smooth(0.06, 0.5, drop) * 0.92, 0], run: along(way, x, z) };
  });
}

function curtain(sheet, { lip, bends }) {
  const wide = bends[0].length - 1;
  const from = sheet.position.length / 3;
  lip.forEach((p, i) => {
    const line = bends[i].slice(0, wide);
    let far = line[0].d;
    line.forEach(({ d, y }, k) => {
      const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(wide - 1, k + 1)]];
      const l = Math.hypot(b.d - a.d, b.y - a.y) || 1;
      const steep = (a.y - b.y) / l;
      if (k) far += Math.hypot(d - line[k - 1].d, y - line[k - 1].y);
      const churn = k > 3 ? 1 - smooth(0.5, 0.9, steep) : 0;
      sheet.point(p.x + p.nx * d, y + ABOVE.curtain, p.z + p.nz * d, {
        n: [p.nx * steep, (b.d - a.d) / l, p.nz * steep],
        white: [k > 2 ? smooth(0.3, 0.75, steep) : 0, churn, 0],
        run: [p.s, far],
      });
      if (i && k) {
        const o = from + (i - 1) * wide + k - 1;
        sheet.index.push(o, o + 1, o + wide + 1, o, o + wide + 1, o + wide);
      }
    });
  });
}

function brook(sheet, chute) {
  const every = 1.2;
  const n = Math.floor(chute.length / every);
  const from = sheet.position.length / 3;
  const half = chute.wide / 2 + 0.8;
  for (let i = 0; i <= n; i++) {
    const s = i * every;
    const [x, z, dx, dz] = chute.pointAt(s);
    const y = chute.heightAlong(s);
    const drop = Math.min(1, Math.abs(chute.heightAlong(s + 0.6) - chute.heightAlong(s - 0.6)) / 0.6);
    for (const side of [-1, 0, 1])
      sheet.point(x - dz * half * side, y, z + dx * half * side, {
        white: [drop * 0.6, 0.3 + drop * 0.6, 0],
        run: [side * half + s * 0.05, s],
      });
    if (!i) continue;
    for (const k of [0, 1]) {
      const o = from + (i - 1) * 3 + k;
      sheet.index.push(o, o + 3, o + 4, o, o + 4, o + 1);
    }
  }
}

function makeMist(spots) {
  const R = rng(31);
  const puffs = spots.flatMap(({ x, y, z, size, many }) =>
    Array.from({ length: many }, () => [
      x + (R() - 0.5) * size,
      y + R() * size * 0.28,
      z + (R() - 0.5) * size,
      size * (0.5 + R() * 0.6),
      R(),
    ]),
  );
  const data = (list, k) => new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), k);
  const place = instancedBufferAttribute(
    data(
      puffs.map((p) => p.slice(0, 3)),
      3,
    ),
  );
  const size = instancedBufferAttribute(
    data(
      puffs.map((p) => p.slice(3, 5)),
      2,
    ),
  );
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
  const age = time.mul(0.09).add(size.y).fract();
  m.positionNode = place.add(vec3(sin(size.y.mul(40).add(time.mul(0.3))).mul(1.5), age.mul(size.x).mul(0.55), 0));
  m.scaleNode = size.x.mul(age.mul(0.7).add(0.6));
  const p = uv().sub(0.5);
  const soft = smoothstep(0.5, 0.08, length(p));
  const curl = noise(p.mul(5).add(vec2(size.y.mul(90), age.mul(-2))));
  m.opacityNode = soft
    .mul(curl.mul(0.8).add(0.2))
    .mul(sin(age.mul(Math.PI)))
    .mul(0.2);
  m.colorNode = vec3(0.86, 0.9, 0.93);
  const sprite = new THREE.Sprite(m);
  sprite.count = puffs.length;
  sprite.frustumCulled = false;
  sprite.renderOrder = 4;
  return sprite;
}

function makeRocks(list, material, shaded) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 0.82 + 0.26 * Math.sin(x * 5.1 + z * 3.7) * Math.cos(y * 4.3 - x * 2.1);
    p.setXYZ(i, x * k, Math.max(-0.5, Math.min(0.42, y * k * 0.8)), z * k * 0.8);
  }
  g.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(g, material, list.length || 1);
  const at = new THREE.Object3D();
  list.forEach(([x, y, z, size, turn], i) => {
    at.position.set(x, y, z);
    at.rotation.set(Math.sin(turn * 7) * 0.12, turn, Math.cos(turn * 5) * 0.12);
    at.scale.set(size * (1 + Math.sin(turn * 3) * 0.3), size * 0.85, size);
    at.updateMatrix();
    mesh.setMatrixAt(i, at.matrix);
  });
  mesh.count = list.length;
  mesh.castShadow = shaded;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export function makeWater(river, { outlines, stones, away, shoreOf }) {
  const [flat, fast] = [new Sheet(), new Sheet()];
  for (const sheet of river.sheets) {
    const { rings, level, box } = sheet;
    if (typeof level !== 'number') {
      rapid(fast, sheet);
      continue;
    }
    const cut = level === HARBOUR && river.inGorge(180, 5950) && box[1] < 5891 && inPolygons([rings], 180, 5950);
    const kept = cut ? rings.map((r) => northOf(r, 5975)).filter((r) => r.length > 5) : rings;
    pour(flat, kept, level);
  }
  for (const { level, parts } of outlines)
    if (typeof level === 'number') for (const { line, shore } of parts) if (shore) margin(flat, line, level);
  for (const { ring, level } of lockPools()) pour(flat, [ring], level);
  if (river.inGorge(180, 5950)) cascade(fast, river);
  for (const fall of river.falls) {
    pool(fast, fall);
    curtain(fast, fall);
  }
  for (const chute of river.chutes) brook(fast, chute);

  const group = new THREE.Group();
  const material = waterMaterial(shoreOf);
  group.add(flat.mesh(material), fast.mesh(material));

  const R = rng(77);
  const mist = river.falls.flatMap(({ lip, bends }) =>
    lip.flatMap((p, i) => {
      if (i % 7) return [];
      const end = bends[i].at(-2).d - 3;
      const tall = bends[i][0].y - bends[i].at(-1).y;
      return [{ x: p.x + p.nx * end, y: bends[i].at(-1).y + 1, z: p.z + p.nz * end, size: tall * 1.5, many: 3 }];
    }),
  );
  group.add(makeMist(mist));

  const falls = river.falls.flatMap(({ lip, bends }) =>
    lip.flatMap((p, i) => {
      if (R() > 0.4) return [];
      const treads = bends[i].filter(({ d, y }, k, line) => k > 3 && line[k - 1].y - y < (d - line[k - 1].d) * 0.6);
      const { d, y } = treads[Math.floor(R() * treads.length)];
      return [[p.x + p.nx * (d + 1), y - 0.4, p.z + p.nz * (d + 1), 0.8 + R() * R() * 3.2, R() * 6]];
    }),
  );
  const brooks = river.chutes.flatMap((chute) =>
    Array.from({ length: Math.round(chute.length / 1.5) }, () => {
      const s = R() * chute.length;
      const [x, z, dx, dz] = chute.pointAt(s);
      const out = R() < 0.75 ? (R() < 0.5 ? -1 : 1) * (chute.wide / 2 + 0.3 + R()) : (R() - 0.5) * chute.wide * 0.7;
      return [x - dz * out, chute.heightAlong(s) - 0.15, z + dx * out, 0.5 + R() * 1.1, R() * 6];
    }),
  );
  const gorge = Array.from({ length: 900 }, () => [-20 + R() * 250, 5886 + R() * 90]).flatMap(([x, z]) =>
    river.inGorge(x, z) && R() < 0.35 ? [[x, river.cascadeAt(x, z) - 0.2, z, 0.8 + R() * 2.4, R() * 6]] : [],
  );
  const shoals = river.sheets.flatMap(({ rings, level, box }) => {
    if (typeof level === 'number') return [];
    const many = Math.min(150, Math.round(((box[2] - box[0]) * (box[3] - box[1])) / 4000));
    return Array.from({ length: many }, () => [
      box[0] + R() * (box[2] - box[0]),
      box[1] + R() * (box[3] - box[1]),
    ]).flatMap(([x, z]) => {
      if (!inPolygons([rings], x, z)) return [];
      const y = river.surfaceAt(x, z);
      return Array.from({ length: 1 + Math.floor(R() * 4) }, () => [
        ...[x + (R() - 0.5) * 16, y - 0.2, z + (R() - 0.5) * 16],
        ...[0.7 + R() * R() * 3.4, R() * 6],
      ]);
    });
  });
  const stone = stoneMaterial();
  const rocks = [falls, [...brooks, ...gorge], [...shoals, ...stones]].map((list, i) =>
    makeRocks(
      list.filter(([x, , z, size]) => away(x, z) > KEEP + size * 1.6),
      stone,
      !i,
    ),
  );
  group.add(...rocks);
  group.userData.update = (cam) => {
    const low = cam.y < 2500;
    for (const r of rocks) r.visible = low;
    group.children[2].visible = low;
  };
  return group;
}
