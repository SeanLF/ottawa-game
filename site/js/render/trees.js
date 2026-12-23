import {
  attribute,
  cos,
  Fn,
  float,
  floor,
  fract,
  length,
  max,
  mix,
  positionGeometry,
  sin,
  smoothstep,
  step,
  time,
  transformNormalToView,
  varying,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { onAnyPath, rng } from '../core/geom.js';
import { round } from '../core/space.js';
import { rgb } from './tsl.js';
import { uFall, uNearTrees, uSnow, uSpring } from './uniforms.js';

function treeGeo(lod) {
  const P = [],
    N = [],
    K = [],
    _I = [],
    add = (geo, k, x, y, z, sx, sy) => {
      geo = geo.index ? geo.toNonIndexed() : geo;
      geo.scale(sx, sy, sx).translate(x, y, z);
      geo.computeVertexNormals();
      const p = geo.attributes.position,
        n = geo.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        P.push(p.getX(i), p.getY(i), p.getZ(i));
        const nx = p.getX(i) - x,
          ny = p.getY(i) - y + 0.5,
          nz = p.getZ(i) - z,
          l = Math.hypot(nx, ny, nz) || 1;
        N.push(...(k ? [nx / l, ny / l, nz / l] : [n.getX(i), n.getY(i), n.getZ(i)]));
        K.push(k);
      }
    };
  if (lod === 1) {
    add(new THREE.CylinderGeometry(0.2, 0.3, 4.4, 3, 1, true), 0, 0, 2.2, 0, 1, 1);
    add(new THREE.IcosahedronGeometry(1, 0), 1, 0, 7, 0, 3.9, 3.8);
    add(new THREE.OctahedronGeometry(1, 0), 1, 1.7, 5.4, 0.7, 2.6, 2.4);
  } else if (lod === 0) {
    add(new THREE.CylinderGeometry(0.16, 0.3, 4.4, 5, 1, true), 0, 0, 2.2, 0, 1, 1);
    add(new THREE.IcosahedronGeometry(1, 1), 1, 0, 7.2, 0, 3.6, 3.5);
    add(new THREE.IcosahedronGeometry(1, 1), 1, 1.9, 5.6, 1, 2.3, 2.1);
    add(new THREE.IcosahedronGeometry(1, 1), 1, -1.6, 5.9, -1.3, 2.5, 2.2);
  } else add(new THREE.OctahedronGeometry(1, 0), 1, 0, 6, 0, 4.2, 5);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('leaf', new THREE.Float32BufferAttribute(K, 1));
  return g;
}

function treeMat(raised) {
  const mat = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.9 }),
    A = attribute('aT', 'vec4'),
    leaf = attribute('leaf', 'float'),
    p = positionGeometry; // x, z, scale, type+rand
  const r = fract(A.w),
    ty = floor(A.w),
    con = step(1.5, ty).mul(step(r, 0.42)),
    Sz = A.z.mul(max(con, step(uNearTrees.z, length(A.xy.sub(uNearTrees.xy))))); // some of the wild trees are pines
  const ca = cos(r.mul(6.28)),
    sa = sin(r.mul(6.28)),
    taper = mix(float(1), max(float(1.25).sub(p.y.div(10)), 0.05), con);
  const lump = sin(p.x.mul(2.1).add(r.mul(40)))
      .mul(sin(p.y.mul(1.9).add(r.mul(17))))
      .mul(sin(p.z.mul(2.3)))
      .mul(0.42)
      .mul(leaf),
    q = p.add(attribute('normal', 'vec3').mul(lump));
  const sway = sin(time.mul(0.9).add(A.x.mul(0.05)).add(r.mul(6)))
    .mul(q.y.mul(q.y))
    .mul(0.0011);
  mat.positionNode = vec3(
    A.x.add(q.x.mul(ca).sub(q.z.mul(sa)).mul(taper).mul(Sz)).add(sway),
    q.y
      .mul(Sz)
      .mul(mix(float(1), float(1.35), con))
      .add(raised ? attribute('aY', 'float') : 0.2),
    A.y.add(q.x.mul(sa).add(q.z.mul(ca)).mul(taper).mul(Sz)),
  );
  const nn = attribute('normal', 'vec3');
  mat.normalNode = transformNormalToView(
    varying(vec3(nn.x.mul(ca).sub(nn.z.mul(sa)), nn.y, nn.x.mul(sa).add(nn.z.mul(ca)))).normalize(),
  );
  const vr = varying(r),
    vcon = varying(con),
    vty = varying(ty),
    vleaf = varying(leaf),
    vy = varying(p.y);
  mat.colorNode = Fn(() => {
    const green = mix(rgb('#38602a'), rgb('#6f8c3a'), vr),
      pine = rgb('#24492f');
    const fall = mix(
      mix(rgb('#c4391d'), rgb('#e08a1e'), fract(vr.mul(7.3))),
      rgb('#d9b430'),
      step(0.72, fract(vr.mul(3.1))),
    );
    const bloom = mix(rgb('#f3b9cb'), rgb('#fbe9ee'), fract(vr.mul(5.3))),
      fresh = mix(green, rgb('#a9c25a'), 0.45);
    const bare = mix(rgb('#6d5f55'), vec3(0.88, 0.92, 0.97), 0.55);
    const l = mix(
        mix(
          mix(green, mix(fresh, bloom, step(0.58, fract(vr.mul(11.9))).mul(float(1).sub(step(1.5, vty)))), uSpring),
          fall,
          uFall.mul(step(0.12, fract(vr.mul(5.7)))),
        ),
        bare,
        uSnow,
      ),
      lc = mix(l, mix(pine, vec3(0.8, 0.86, 0.9), uSnow.mul(smoothstep(4, 9, vy)).mul(0.7)), vcon);
    return mix(rgb('#4d3d30'), lc.mul(smoothstep(1.5, 9, vy).mul(0.55).add(0.55)), vleaf);
  })();
  return mat;
}

export function treeInstances(l, y, cx, cz, rad, cy) {
  // trees on a slope
  RT ??= [treeGeo(1), treeGeo(2)];
  RM ??= treeMat(true);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(l), 4),
    ay = new THREE.InstancedBufferAttribute(new Float32Array(y), 1);
  return RT.map((t) => {
    const g = new THREE.InstancedBufferGeometry();
    for (const n of ['position', 'normal', 'leaf']) g.setAttribute(n, t.attributes[n]);
    g.setAttribute('aT', at);
    g.setAttribute('aY', ay);
    g.instanceCount = y.length;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), rad);
    const m = new THREE.Mesh(g, RM);
    m.receiveShadow = true;
    m.visible = false;
    return m;
  });
}

let RT, RM;

const CELL = 500;
const LOT = 32;
const TRUNK = 0.3;

function furnished(B) {
  const cells = new Set();
  for (let b = 0; b < B.n; b++) {
    if (!B.dist[b] && !B.park[b]) continue;
    const ring = B.ring(b);
    const xs = ring.filter((_, i) => i % 2 === 0);
    const zs = ring.filter((_, i) => i % 2);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    for (let i = Math.floor((x0 - 5) / LOT); i <= (x1 + 5) / LOT; i++)
      for (let j = Math.floor((z0 - 5) / LOT); j <= (z1 + 5) / LOT; j++) cells.add(i * 8192 + j);
  }
  return (x, z) => cells.has(Math.floor(x / LOT) * 8192 + Math.floor(z / LOT));
}

export function makeTrees(D, G, treeBuf, B, placed, land, onBanks) {
  const [ox, oz] = D.o,
    tv = new DataView(treeBuf),
    T = [treeGeo(0), treeGeo(1), treeGeo(2)],
    group = new THREE.Group(),
    cells = new Map(),
    level = treeMat(false),
    raised = treeMat(true);
  const paved = onAnyPath([
    ...G.trams.map(({ p }) => ({ p, half: 7.4 })),
    ...G.edge.map((p) => ({ p, half: 5.4 })),
    { p: G.ride, half: 3.6 },
  ]);
  const lists = new Map(),
    busy = furnished(B),
    push = (x, z, s, t) => {
      if (paved(x, z)) return;
      const y = land.heightAt(x, z);
      if (land.built(x, z) || (y < -0.3 && land.waterAt(x, z) !== undefined)) return;
      if (busy(x, z) && !placed.claim([round(x, z, TRUNK * s, 4)], 0.5)) return;
      const k = Math.floor((x - ox) / CELL) * 128 + Math.floor((z - oz) / CELL);
      let a = lists.get(k);
      if (!a) {
        a = [];
        lists.set(k, a);
      }
      a.push(x, z, s, t, y + 0.2);
    };
  for (const [, from, n] of D.tc)
    for (let i = 0; i < n; i++) {
      const o = (from + i) * 6;
      push(
        tv.getUint16(o, true) / 2 + ox,
        tv.getUint16(o + 2, true) / 2 + oz,
        tv.getUint8(o + 5) / 100,
        tv.getUint8(o + 4) + ((i * 0.6180339) % 1) * 0.99,
      );
    }
  for (let i = 0; i < onBanks.length; i += 4) push(onBanks[i], onBanks[i + 1], onBanks[i + 2], onBanks[i + 3]);
  const R = rng(7),
    inside = (P, x, z, m) => {
      let c = false,
        best = 1e9;
      for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
        const ax = P[j],
          az = P[j + 1],
          bx = P[i],
          bz = P[i + 1];
        if (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) c = !c;
        const dx = bx - ax,
          dz = bz - az,
          t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
      }
      return c && best > m;
    };
  for (let b = 0; b < B.n; b++) {
    // street trees round every block, gardens inside
    const P = B.ring(b),
      park = B.park[b];
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9,
      area = 0;
    for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
      area += P[j] * P[i + 1] - P[i] * P[j + 1];
      x0 = Math.min(x0, P[i]);
      x1 = Math.max(x1, P[i]);
      z0 = Math.min(z0, P[i + 1]);
      z1 = Math.max(z1, P[i + 1]);
    }
    const sg = area > 0 ? 1 : -1,
      square = park >= 2,
      hole = park === 3 ? B.venue.get(b) : null;
    let rest = 5;
    for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
      const dx = P[i] - P[j],
        dz = P[i + 1] - P[j + 1],
        L = Math.hypot(dx, dz) || 1;
      let t = rest;
      for (; t < L; t += 18)
        push(
          P[j] + (dx * t) / L + (dz / L) * 2 * sg,
          P[j + 1] + (dz * t) / L - (dx / L) * 2 * sg,
          0.62 + R() * 0.3,
          1 + R() * 0.99,
        );
      rest = t - L;
    }
    const pw = B.paths[b],
      onPath = (x, z) => {
        if (pw)
          for (let i = 0; i < pw.length; i += 2) if (Math.abs(pw[i] - x) + Math.abs(pw[i + 1] - z) < 6.5) return true;
        return false;
      };
    const sp = square ? 17 : park ? 11 : 10,
      n = ((x1 - x0) * (z1 - z0)) / sp / sp;
    for (let i = 0; i < n; i++) {
      const x = x0 + R() * (x1 - x0),
        z = z0 + R() * (z1 - z0);
      if (inside(P, x, z, park ? 3 : 17))
        onPath(x, z) ||
          (hole && Math.hypot(x - hole[2], z - hole[3]) < hole[4] + 5) ||
          push(x, z, (park ? 0.8 : 0.62) + R() * 0.5, R() * 0.99);
    }
  }
  const shuffled = (list) => {
    const n = list.length / 5;
    const order = Uint32Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(R() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const [at, heights] = [new Float32Array(n * 4), new Float32Array(n)];
    order.forEach((from, i) => {
      for (let q = 0; q < 4; q++) at[i * 4 + q] = list[from * 5 + q];
      heights[i] = list[from * 5 + 4];
    });
    return {
      at: new THREE.InstancedBufferAttribute(at, 4),
      y: heights.some((y) => y !== heights[0] || y < 0) ? new THREE.InstancedBufferAttribute(heights, 1) : null,
    };
  };
  const plant = (template, { at, y }, x, z, radius) => {
    const g = new THREE.InstancedBufferGeometry();
    for (const n of ['position', 'normal', 'leaf']) g.setAttribute(n, template.attributes[n]);
    g.setAttribute('aT', at);
    if (y) g.setAttribute('aY', y);
    g.instanceCount = at.count;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y ? -8 : 5, z), radius);
    const m = new THREE.Mesh(g, y ? raised : level);
    m.castShadow = m.receiveShadow = true;
    m.visible = false;
    group.add(m);
    return m;
  };
  const woods = new Map();
  let total = 0;
  for (const [k, l] of lists) {
    const kx = Math.floor(k / 128);
    const kz = k % 128;
    const cx = kx * CELL + ox + CELL / 2;
    const cz = kz * CELL + oz + CELL / 2;
    const trees = shuffled(l);
    const cell = { cx, cz, n: trees.at.count, pair: T.map((t) => plant(t, trees, cx, cz, CELL * 0.75)) };
    total += cell.n;
    cells.set(k, cell);
    const w = (kx >> 2) * 32 + (kz >> 2);
    if (!woods.has(w))
      woods.set(w, {
        cx: ((kx >> 2) * 4 + 2) * CELL + ox,
        cz: ((kz >> 2) * 4 + 2) * CELL + oz,
        list: [],
        cells: [],
      });
    const wood = woods.get(w);
    wood.cells.push(cell);
    for (const v of l) wood.list.push(v);
  }
  for (const wood of woods.values()) {
    const trees = shuffled(wood.list);
    wood.n = trees.at.count;
    wood.list = null;
    wood.far = plant(T[2], trees, wood.cx, wood.cz, CELL * 2.9);
    wood.far.castShadow = false;
  }
  const away = (cam, c, half) =>
    Math.hypot(Math.max(0, Math.abs(cam.x - c.cx) - half), Math.max(0, Math.abs(cam.z - c.cz) - half), cam.y);
  const thin = (d) => (d > 6500 ? 0.4 : d > 3800 ? 0.7 : 1);
  group.userData = {
    cells,
    total,
    near(x, z, r) {
      const found = [];
      for (const { cx, cz, pair } of cells.values()) {
        if (Math.abs(cx - x) > CELL / 2 + r || Math.abs(cz - z) > CELL / 2 + r) continue;
        const a = pair[0].geometry.attributes.aT.array;
        for (let i = 0; i < a.length; i += 4)
          if (Math.abs(a[i] - x) < r && Math.abs(a[i + 1] - z) < r)
            found.push(round(a[i], a[i + 1], TRUNK * a[i + 2], 5 * a[i + 2]));
      }
      return found;
    },
    update(cam, q) {
      for (const wood of woods.values()) {
        const d = away(cam, wood, CELL * 2);
        const far = d >= 1100 * q;
        wood.far.visible = far && d < 12000 * q;
        wood.far.geometry.instanceCount = Math.round(wood.n * thin(d));
        for (const c of wood.cells) {
          const e = far ? 0 : away(cam, c, CELL / 2);
          const level = far ? 3 : e < 260 * q ? 0 : e < 1100 * q ? 1 : 2;
          for (let i = 0; i < 3; i++) c.pair[i].visible = i === level;
          c.pair[1].castShadow = e < 900 * q;
          c.pair[2].castShadow = false;
          c.pair[2].geometry.instanceCount = Math.round(c.n * thin(e));
        }
      }
    },
  };
  return group;
}
