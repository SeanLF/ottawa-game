import {
  attribute,
  cameraPosition,
  Fn,
  float,
  floor,
  instancedBufferAttribute,
  length,
  max,
  mix,
  normalize,
  positionGeometry,
  positionWorld,
  sin,
  smoothstep,
  time,
  transformNormalToView,
  uv,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { currentOf } from '../core/current.js';
import { inPolygons, rng } from '../core/geom.js';
import { KEEP } from '../core/ledges.js';
import { lockPools } from '../core/locks.js';
import { stoneMaterial } from './cliffs.js';
import { hash, noise, rgb } from './tsl.js';
import { uSnow } from './uniforms.js';

const RAPID = 8;
const POOL = 3;
const MARGIN = { water: 7, land: 14, joint: 3, points: 3 };
const HARBOUR = -1.2;
const FOAMY = -24;
const ABOVE = 0.06;
const RIVER = -2;
const COVER = 1.5;

const wave = (p) =>
  sin(p.x.mul(0.21).add(time.mul(0.9)))
    .add(sin(p.y.mul(0.27).sub(time.mul(0.7)).add(p.x.mul(0.08))))
    .add(noise(p.mul(0.35).add(time.mul(0.35))).mul(2.4));

const wetGround = Fn(([xz, sand]) => {
  const stones = hash(floor(xz.mul(1.9).add(noise(xz.mul(1.3)).mul(1.4))));
  const silt = noise(xz.mul(0.23));
  const pebbles = mix(rgb('#4a4336'), rgb('#7b705a'), stones.mul(0.6).add(silt.mul(0.4)));
  return mix(pebbles, mix(rgb('#8a7a58'), rgb('#a08e68'), silt), sand);
});

function waterMaterial(over, shoreOf) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, side: THREE.DoubleSide });
  Object.assign(m, { polygonOffset: over, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  const flow = attribute('flow', 'vec4');
  const run = varying(attribute('run', 'vec3'));
  const drift = run.z;
  const base = varying(attribute('normal', 'vec3'));
  const course = varying(flow.xy);
  const rush = varying(flow.z);
  const curtain = varying(flow.w);
  const xz = positionWorld.xz;
  const away = length(positionWorld.sub(cameraPosition));
  const seen = shoreOf(xz).toVar();
  const inland = varying(positionGeometry.y).lessThan(RIVER).and(seen.x.greaterThan(COVER));
  m.maskNode = inland.not().or(rush.add(curtain).greaterThan(0.3));
  const off = seen.x.negate().max(0).toVar();
  const calm = float(1).sub(smoothstep(0.02, 0.2, rush.add(curtain)));
  const down = vec2(run.x, run.y.sub(time.mul(1.4))).toVar();
  const open = smoothstep(0.42, 0.62, drift.add(noise(vec2(run.x.mul(0.012), run.y.mul(0.0035))).mul(0.42)));
  const ice = uSnow.mul(calm).mul(float(1).sub(open));
  const slick = smoothstep(0.32, 0.62, noise(vec2(down.x.mul(0.026), down.y.mul(0.0045))));

  const e = 0.8;
  const fade = float(1)
    .sub(smoothstep(300, 2600, away))
    .mul(float(1).sub(ice))
    .mul(0.055)
    .mul(mix(float(1), slick.mul(1.05).add(0.25), smoothstep(0, 0.1, drift)))
    .add(0.004);
  const h0 = wave(xz);
  const hx = wave(xz.add(vec2(e, 0)));
  const hz = wave(xz.add(vec2(0, e)));
  const along = xz.x.mul(course.x).add(xz.y.mul(course.y));
  const across = xz.x.mul(course.y).sub(xz.y.mul(course.x));
  const chop = noise(vec2(along.mul(0.34).sub(time.mul(0.5)), across.mul(0.23)))
    .sub(0.5)
    .mul(rush)
    .mul(1.5);
  const streak = noise(vec2(run.x.mul(1.3), run.y.mul(0.22).sub(time.mul(1.5))));
  const lean = vec3(h0.sub(hx).mul(fade).add(chop.mul(course.x)), 0, h0.sub(hz).mul(fade).add(chop.mul(course.y)));
  m.normalNode = transformNormalToView(
    normalize(
      base.add(lean).add(vec3(streak.sub(0.5).mul(curtain).mul(0.7), 0, streak.sub(0.5).mul(curtain).mul(0.7))),
    ),
  );

  const white = Fn(() => {
    const fixed = noise(vec2(along.mul(0.11), across.mul(0.07))).toVar();
    const torn = noise(vec2(along.mul(0.09).sub(time.mul(0.55)), across.mul(0.55)));
    const fine = noise(vec2(along.mul(0.6).sub(time.mul(1.9)), across.mul(1.7)));
    const riffle = smoothstep(1.02, 1.42, fixed.add(torn.mul(0.5)).add(fine.mul(0.3)).add(rush.mul(0.42)));
    const boil = smoothstep(0.55, 1, rush).mul(fine.mul(0.5).add(0.5));
    const thin = noise(vec2(run.x.mul(4.7), run.y.mul(0.5).sub(time.mul(3.1))));
    const sheet = smoothstep(0.16, 0.75, streak.mul(0.62).add(thin.mul(0.5)));
    const bend = noise(down.mul(0.017)).mul(24);
    const lane = noise(vec2(down.x.add(bend).mul(0.085), down.y.mul(0.0085)));
    const line = smoothstep(0.075, 0, lane.sub(0.5).abs());
    const lumps = noise(vec2(down.x.mul(0.5), down.y.mul(0.13)));
    const flecks = noise(vec2(down.x.mul(2.1), down.y.mul(1.1)));
    const scraps = lumps.mul(0.62).add(flecks.mul(0.5));
    const strings = line.mul(smoothstep(0.55, 0.92, scraps)).mul(drift.mul(0.9).add(0.12));
    const rafts = smoothstep(1.16, 1.5, lumps.mul(0.6).add(flecks.mul(0.35)).add(drift.mul(0.75)));
    const drifting = max(strings.mul(smoothstep(0.02, 0.1, drift)), rafts.mul(0.8));
    return max(max(riffle.mul(smoothstep(0.02, 0.25, rush)), drifting), max(boil, sheet.mul(curtain)));
  })();
  const shoal = noise(xz.mul(0.024))
    .sub(0.45)
    .mul(smoothstep(1, 12, off))
    .mul(13);
  const reach = off.sub(shoal).max(0);
  const channel = mix(rgb('#0d3a4c'), rgb('#17596a'), noise(xz.mul(0.0016)));
  const shelf = mix(rgb('#5c6446'), channel, smoothstep(1.5, 21, reach));
  const deep = mix(wetGround(xz, seen.y), shelf, smoothstep(0, 4.5, off));
  const thinWater = mix(deep, rgb('#3f7f7c'), max(curtain.mul(0.8), rush.mul(0.35)));
  const frozen = mix(
    rgb('#b8cfdc'),
    rgb('#e8eff4'),
    smoothstep(0.35, 0.7, noise(xz.mul(0.012)).add(noise(xz.mul(0.11)).mul(0.3))),
  );
  m.colorNode = mix(mix(thinWater, vec3(0.86, 0.92, 0.93), white), frozen, ice);
  m.roughnessNode = mix(mix(float(0.14), float(0.75), white), float(0.5), ice);
  return m;
}

class Sheet {
  position = [];
  normal = [];
  flow = [];
  run = [];
  index = [];

  point(x, y, z, { n = [0, 1, 0], flow = [1, 0, 0, 0], run = [0, 0, 0] } = {}) {
    this.position.push(x, y, z);
    this.normal.push(...n);
    this.flow.push(...flow);
    this.run.push(...run);
    return this.position.length / 3 - 1;
  }

  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('flow', new THREE.Float32BufferAttribute(this.flow, 4));
    g.setAttribute('run', new THREE.Float32BufferAttribute(this.run, 3));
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
      const { y, flow } = at(x, z);
      ids[k] = sheet.point(x, y, z, { flow });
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

function rapid(sheet, { rings, level, box }) {
  const [high, low, x0, z0, x1, z1] = level;
  const l = Math.hypot(x1 - x0, z1 - z0);
  const [dx, dz] = [(x1 - x0) / l, (z1 - z0) / l];
  ripple(
    sheet,
    box.map((v, k) => v + (k < 2 ? -2 : 2) * RAPID),
    RAPID,
    (x, z) => inPolygons([rings], x, z),
    (x, z) => {
      const t = ((x - x0) * dx + (z - z0) * dz) / l;
      const c = Math.max(0, Math.min(1, t));
      const rush = smooth(-0.02, 0.16, t) * smooth(1.05, 0.72, t);
      const bump = Math.sin(t * 61 + Math.sin(x * 0.031 - z * 0.024) * 2.4) * 0.34 * rush;
      return { y: high + (low - high) * c + bump + 0.02, flow: [dx, dz, rush * 0.62, 0] };
    },
    AROUND,
  );
}

function cascade(sheet, river) {
  const box = [-24, 5884, 232, 5978];
  ripple(sheet, box, POOL, river.inGorge, (x, z) => {
    const y = river.cascadeAt(x, z);
    const [ax, az] = [river.cascadeAt(x + 2, z) - y, river.cascadeAt(x, z + 2) - y];
    const l = Math.hypot(ax, az) || 1;
    const drop = Math.min(1, l / 0.9);
    return { y: y + 0.03, flow: [-ax / l, -az / l, 0.42 + drop * 0.55, 0] };
  });
}

function curtain(sheet, { lip, bends }) {
  const wide = bends[0].length;
  const from = sheet.position.length / 3;
  lip.forEach((p, i) => {
    const line = bends[i];
    let far = 0;
    line.forEach(({ d, y }, k) => {
      const [a, b] = [line[Math.max(0, k - 1)], line[Math.min(wide - 1, k + 1)]];
      const l = Math.hypot(b.d - a.d, b.y - a.y) || 1;
      const steep = (a.y - b.y) / l;
      if (k) far += Math.hypot(d - line[k - 1].d, y - line[k - 1].y);
      const churn = k > 2 ? smooth(wide - 1, wide - 2.4, k) * 0.95 : k === 2 ? 0.25 : 0;
      sheet.point(p.x + p.nx * d, y + ABOVE, p.z + p.nz * d, {
        n: [p.nx * steep, (b.d - a.d) / l, p.nz * steep],
        flow: [p.nx, p.nz, churn * (1 - smooth(0.5, 0.9, steep)), smooth(0.3, 0.75, steep)],
        run: [p.s, far, 0],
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
        flow: [dx, dz, 0.35 + drop * 0.6, drop * 0.6],
        run: [side * half + s * 0.05, s, 0],
      });
    if (!i) continue;
    for (const k of [0, 1]) {
      const o = from + (i - 1) * 3 + k;
      sheet.index.push(o, o + 3, o + 4, o, o + 4, o + 1);
    }
  }
}

function stream(sheet, river) {
  const { points, cells } = currentOf(river);
  const from = sheet.position.length / 3;
  for (const { x, z, along, across } of points) {
    const foam = (0.24 + 0.76 * Math.exp(-along / 900)) * smooth(-1880, -1500, z);
    sheet.point(x, FOAMY + 0.02, z, { run: [across, along, foam] });
  }
  for (let i = 0; i < cells.length; i += 4) {
    const [a, b, c, d] = cells.slice(i, i + 4).map((k) => from + k);
    sheet.index.push(a, b, c, a, c, d);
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
  for (const fall of river.falls) curtain(fast, fall);
  for (const chute of river.chutes) brook(fast, chute);

  const group = new THREE.Group();
  stream(fast, river);
  group.add(flat.mesh(waterMaterial(false, shoreOf)), fast.mesh(waterMaterial(true, shoreOf)));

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
      const line = bends[i];
      const k = 3 + Math.floor(R() * (line.length - 4));
      const { d, y } = line[k];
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
