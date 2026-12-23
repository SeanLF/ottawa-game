// Builds the city from city.json (lots, blocks) and ground.json (water, parks, tram lines)
import * as THREE from 'three/webgpu';
import {
  Fn,
  float,
  vec2,
  vec3,
  attribute,
  varying,
  positionWorld,
  positionGeometry,
  cameraPosition,
  normalWorldGeometry,
  transformNormalToView,
  floor,
  fract,
  sin,
  cos,
  dot,
  mix,
  step,
  smoothstep,
  max,
  min,
  abs,
  fwidth,
  time,
  length,
  If,
  select,
} from 'three/tsl';
import { cityUniforms as U, uSnow, uFall, uSpring, uNearTrees, uNearFolk, uClock } from './uniforms.js';

const rgb = (h) => {
  const c = new THREE.Color(h);
  return vec3(c.r, c.g, c.b);
};
const hash = Fn(([p]) => fract(sin(dot(fract(p.mul(0.0137)).mul(1024), vec2(12.9898, 78.233))).mul(43758.5453)));
const noise = Fn(([p]) => {
  const i = floor(p),
    f = fract(p),
    u = f.mul(f).mul(float(3).sub(f.mul(2)));
  return mix(
    mix(hash(i), hash(i.add(vec2(1, 0))), u.x),
    mix(hash(i.add(vec2(0, 1))), hash(i.add(vec2(1, 1))), u.x),
    u.y,
  );
});
const snowOn = (col, amt = 1) => mix(col, vec3(0.86, 0.9, 0.96), uSnow.mul(amt));
export const gunzip = async (b64) => {
  const u = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
};
export function rng(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- buildings: one template, everything else per instance
const wallOnly = (vL, nl) => step(vL, 1.001).mul(float(1).sub(varying(step(0.9, nl.y))));
function lotTemplate() {
  // position = (x, level, z): level 0 street, 1 eaves, 2 roof (inset by the shader)
  const p = [],
    n = [],
    id = [],
    q = (a, b, c, d, nn) => {
      const o = p.length / 3;
      for (const v of [a, b, c, d]) {
        p.push(...v);
        n.push(...nn);
      }
      id.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
  const h = 0.5,
    S = [
      [
        [-h, -h],
        [h, -h],
        [0, -1],
      ],
      [
        [h, -h],
        [h, h],
        [1, 0],
      ],
      [
        [h, h],
        [-h, h],
        [0, 1],
      ],
      [
        [-h, h],
        [-h, -h],
        [-1, 0],
      ],
    ];
  for (const [a, b, nn] of S)
    for (const l of [0, 1])
      q([b[0], l, b[1]], [a[0], l, a[1]], [a[0], l + 1, a[1]], [b[0], l + 1, b[1]], [nn[0], l * 0.6, nn[1]]);
  q([-h, 2, h], [h, 2, h], [h, 2, -h], [-h, 2, -h], [0, 1, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setIndex(id);
  return g;
}
const PAL = [
  // wall colours: core limestone and brick, hubs, neighbourhoods, timber towers, landmarks
  ['#d8c9a8', '#c9b28c', '#b5654a', '#e3d6bd', '#a44f3a', '#d9a441', '#d9a679', '#efe6d2'],
  ['#e8dcc6', '#c4715a', '#d3a24c', '#f0e9dc', '#5f8a95', '#e2b98a', '#b85c48', '#d5c7b0'],
  ['#c96f4f', '#e9d3a7', '#f3ece0', '#a9502f', '#d9ae58', '#7d97a0', '#e6c08f', '#cf9a92'],
  ['#c89a66', '#b98452', '#d6b184', '#a97747', '#b9ad93', '#a9c4c6', '#ddd2bb', '#ccc'],
  // districts: market, students, nightlife, teens, food, families, makers, village, Vanier, quiet streets
  ['#b9583f', '#d9b27a', '#a8452f', '#e6d3ae', '#7d8f7a', '#c98a52', '#f0e4cc', '#93402f'],
  ['#8f3f34', '#a5523f', '#c9a27c', '#7a3a33', '#e4d6bf', '#b06a4a', '#94503e', '#d8c3a0'],
  ['#3f4a5c', '#6a3f52', '#c08a5c', '#2f5560', '#d9cdb8', '#84503c', '#54506e', '#b7a58a'],
  ['#e9e4d8', '#e2703a', '#3f8fa3', '#f2c14b', '#d8d3c6', '#5c6b73', '#e9e4d8', '#c9485b'],
  ['#e0a15c', '#c65b3c', '#e8c98a', '#8aa07a', '#d98c6a', '#f1dfbb', '#b8472f', '#dcb06a'],
  ['#a8503c', '#c4785a', '#e8dcc4', '#8c9c80', '#b9654a', '#d6bd98', '#9c4a38', '#f0e8d8'],
  ['#8a8f8c', '#a9573c', '#d6cdbb', '#5f6d6a', '#c98d4a', '#b4a48c', '#7c4a38', '#e3dccb'],
  ['#c9d0c4', '#8fa5a8', '#e9dcc0', '#b8674a', '#d9c39a', '#a3b195', '#f1ead9', '#c4906a'],
  ['#c9604a', '#e6c36a', '#6f97a8', '#efe3cb', '#9c5a72', '#d98a4e', '#86a67c', '#e8d2b0'],
  ['#e6d9c0', '#b6705a', '#a7b59a', '#d9c4a0', '#f0e8da', '#9a5a48', '#c7b08c', '#8fa09a'],
];
export function makeBuildings(D, buf) {
  const v = new DataView(buf),
    base = lotTemplate(),
    R = 14,
    [ox, oz] = D.o,
    group = new THREE.Group(),
    col = new THREE.Color();
  const flat = PAL.flat().map((h) => {
    col.set(h);
    return [col.r, col.g, col.b];
  });
  const mat = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
  const A = attribute('aA', 'vec4'),
    B = attribute('aB', 'vec4'),
    C = attribute('aC', 'vec4'); // xz, sin, cos | len, depth, height, roof | colour, style+rand
  const P = positionGeometry,
    lvl = P.y,
    c = A.w,
    s = A.z;
  const raw = floor(C.w),
    homey = step(127.5, raw),
    kind = raw.sub(homey.mul(128)),
    rnd = fract(C.w);
  const copper = step(27.5, kind).mul(step(kind, 28.5));
  const inset = select(copper.greaterThan(0.5), B.y.mul(0.44), B.w.mul(0.55)).mul(step(1.5, lvl));
  const lx = P.x.mul(B.x.sub(inset.mul(2))),
    lz = P.z.mul(B.y.sub(inset.mul(2)));
  mat.positionNode = vec3(
    A.x.add(lx.mul(c)).sub(lz.mul(s)),
    B.z.mul(min(lvl, 1)).add(B.w.mul(max(lvl.sub(1), 0))),
    A.y.add(lx.mul(s)).add(lz.mul(c)),
  );
  const nl = attribute('normal', 'vec3'),
    nw = varying(vec3(nl.x.mul(c).sub(nl.z.mul(s)), nl.y, nl.x.mul(s).add(nl.z.mul(c))));
  mat.normalNode = transformNormalToView(nw.normalize());
  const vU = varying(mix(lx, lz, step(0.5, abs(nl.x)))),
    vL = varying(lvl),
    vC = varying(C.xyz),
    vK = varying(kind),
    vHome = varying(homey),
    vR = varying(rnd),
    vH = varying(B.z),
    vTop = varying(step(0.9, nl.y)),
    vRoofH = varying(B.w),
    vLX = varying(vec2(lx, lz));
  const y = positionWorld.y,
    dist = length(positionWorld.sub(cameraPosition));
  const roofy = step(1.001, vL).mul(float(1).sub(vTop)),
    wall = float(1).sub(roofy).mul(float(1).sub(vTop));
  const fy = y.div(3.3),
    fx = vU.div(2.9),
    cellId = vec2(floor(fx).add(vR.mul(91)), floor(fy).add(vR.mul(57)));
  const aax = fwidth(fx),
    aay = fwidth(fy),
    far = smoothstep(0.35, 0.9, max(aax, aay));
  const band = (t, a, b, w) => smoothstep(a.sub(w), a.add(w), t).mul(float(1).sub(smoothstep(b.sub(w), b.add(w), t)));
  const shop = step(y, 4.2).mul(float(1).sub(vHome)),
    door = step(y, 2.5)
      .mul(vHome)
      .mul(wallOnly(vL, nl))
      .mul(step(abs(fract(vU.div(8.7)).sub(0.5)), 0.065));
  const win = mix(
    band(fract(fx), float(0.26), float(0.74), aax).mul(band(fract(fy), float(0.2), float(0.82), aay)),
    float(0.33),
    far,
  )
    .mul(wall)
    .mul(step(y, vH.sub(0.6)));
  const shopWin = mix(band(fract(vU.div(5.2)), float(0.08), float(0.92), fwidth(vU.div(5.2))), float(0.7), far)
    .mul(step(0.4, y))
    .mul(step(y, 3.3))
    .mul(shop)
    .mul(wall);
  const glass = max(win.mul(float(1).sub(shop)), shopWin);
  const tower = step(23.5, vK).mul(step(vK, 27.5)),
    hub = step(7.5, vK).mul(step(vK, 15.5));
  const balcony = step(fract(fy), 0.16)
    .mul(max(tower, hub.mul(step(0.55, vR))))
    .mul(wall)
    .mul(float(1).sub(far.mul(0.6)))
    .mul(step(4.5, y));
  const awning = step(3.3, y)
      .mul(step(y, 4.1))
      .mul(wall)
      .mul(max(step(vK, 23.5), step(31.5, vK)))
      .mul(float(1).sub(vHome)),
    did = floor(vK.sub(32).div(8)),
    neon = step(1.5, did).mul(step(did, 2.5));
  mat.colorNode = Fn(() => {
    const w = vC.mul(vR.mul(0.18).add(0.88)).toVar();
    w.mulAssign(float(1).sub(step(fract(fy), 0.07).mul(wall).mul(0.16).mul(float(1).sub(far)))); // string courses
    const bay = hash(vec2(floor(vU.div(5.2)).add(vR.mul(83)), vK)),
      aw = mix(
        mix(rgb('#a82e2a'), rgb('#1f6b5e'), step(0.2, bay)),
        mix(mix(rgb('#dc9a2c'), rgb('#275d8c'), step(0.6, bay)), rgb('#efe5d0'), step(0.8, bay)),
        step(0.4, bay),
      );
    w.assign(mix(w, aw, awning.mul(float(1).sub(far)).mul(0.85)));
    const leaf = mix(rgb('#3f6b32'), rgb('#a8642c'), uFall.mul(0.7))
      .mul(noise(vec2(vU, y).mul(1.7)).mul(0.7).add(0.6))
      .toVar();
    leaf.assign(mix(leaf, rgb('#6b5a4c'), uSnow.mul(0.85)));
    const ivy = step(0.7, fract(vR.mul(13.7)))
      .mul(
        smoothstep(
          0.42,
          0.55,
          noise(vec2(vU.mul(0.22).add(vR.mul(50)), y.mul(0.16))).add(float(1).sub(y.div(26)).mul(0.22)),
        ),
      )
      .mul(wall)
      .mul(max(step(vK, 27.5), step(31.5, vK)));
    w.assign(mix(w, leaf, max(balcony, ivy.mul(0.9))));
    const art = max(
        step(2.5, did).mul(step(did, 3.5)),
        step(5.5, did)
          .mul(step(did, 6.5))
          .add(step(7.5, did).mul(step(did, 8.5))),
      )
        .mul(step(0.72, fract(vR.mul(29.3))))
        .mul(wall)
        .mul(step(4.2, y)),
      q = noise(vec2(vU.mul(0.16).add(vR.mul(70)), y.mul(0.14))),
      q2 = noise(vec2(vU.mul(0.3).add(vR.mul(20)), y.mul(0.25).add(5)));
    w.assign(
      mix(
        w,
        mix(
          mix(rgb('#1f3b57'), rgb('#e8562f'), step(0.42, q)),
          mix(rgb('#f3c93f'), rgb('#f6efe0'), step(0.5, q2)),
          step(0.6, q),
        ),
        art.mul(0.92),
      ),
    );
    w.assign(mix(w, rgb('#2b3a44'), glass.mul(0.85)));
    w.assign(mix(w, mix(rgb('#7a2f26'), mix(rgb('#22504a'), rgb('#c98f2e'), step(0.66, vR)), step(0.33, vR)), door));
    const cop = step(27.5, vK).mul(step(vK, 28.5));
    const slope = mix(mix(rgb('#4c5157'), rgb('#7d3b2c'), step(0.6, vR)), rgb('#6fa592'), cop).mul(
      noise(vec2(vU.mul(0.8), y.mul(4)))
        .mul(0.25)
        .add(0.8),
    );
    const dorm = band(fract(fx.mul(0.5)), float(0.34), float(0.62), aax)
      .mul(step(0.7, y.sub(vH)))
      .mul(step(y.sub(vH), 2.3))
      .mul(float(1).sub(cop))
      .mul(float(1).sub(far));
    w.assign(mix(w, mix(slope, rgb('#29343b'), dorm), roofy));
    // flat roofs: gardens, paths and solar
    const g = noise(vLX.mul(0.33).add(vR.mul(77))),
      solar = step(0.62, vR)
        .mul(step(abs(fract(vLX.x.div(3.4)).sub(0.5)), 0.36))
        .mul(step(abs(vLX.y), 3.6));
    const garden = mix(mix(rgb('#6f8f4a'), rgb('#3f6b34'), g), mix(rgb('#a98a4a'), rgb('#8a5a2e'), g), uFall.mul(0.6));
    const top = mix(mix(garden, rgb('#cfc4ae'), step(0.8, g)), rgb('#1d2f4a'), solar.mul(step(0.8, vR)));
    w.assign(mix(w, select(vRoofH.greaterThan(0.5), mix(rgb('#5a5f63'), rgb('#6fa592'), cop), top), vTop));
    w.assign(mix(w, vec3(0.86, 0.9, 0.96), uSnow.mul(max(vTop, roofy.mul(0.75))).mul(0.94)));
    return w;
  })();
  mat.roughnessNode = mix(float(0.86), float(0.16), glass);
  const lit = step(hash(cellId), mix(float(0.34), float(0.42), hash(vec2(vR.mul(31), 3))));
  const warm = mix(vec3(1, 0.66, 0.33), vec3(1, 0.82, 0.6), hash(cellId.add(7)));
  mat.emissiveNode = mix(
    vec3(1, 0.16, 0.5),
    mix(vec3(0.1, 0.8, 1), vec3(1, 0.55, 0.1), step(0.66, fract(vR.mul(7.7)))),
    step(0.33, fract(vR.mul(7.7))),
  )
    .mul(awning)
    .mul(neon)
    .mul(U.uInteriorGlow.sub(0.45).max(0))
    .mul(9)
    .add(
      warm
        .mul(U.uInteriorGlow.sub(0.4).max(0))
        .mul(glass)
        .mul(mix(mix(lit, float(0.15), far), mix(float(1.15), float(0.6), far), shop))
        .mul(1.75),
    );
  mat.aoNode = mix(smoothstep(-3, 14, y).mul(0.45).add(0.55), float(1), vTop);
  for (const [k, from, n] of D.bc) {
    const a = new Float32Array(n * 4),
      b = new Float32Array(n * 4),
      cc = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const o = (from + i) * R,
        an = (v.getUint16(o + 6, true) / 65535) * Math.PI * 2,
        st = v.getUint8(o + 10),
        r = v.getUint8(o + 11);
      a.set([v.getUint16(o, true) / 2 + ox, v.getUint16(o + 2, true) / 2 + oz, Math.sin(an), Math.cos(an)], i * 4);
      b.set([v.getUint8(o + 4) / 4, v.getUint8(o + 5) / 4, v.getUint8(o + 8) / 2, v.getUint8(o + 9) / 10], i * 4);
      const k7 = st & 127,
        pc =
          k7 < 28 || k7 > 31
            ? flat[k7]
            : k7 === 29
              ? [0.62, 0.74, 0.78]
              : k7 === 30
                ? [0.78, 0.7, 0.56]
                : [0.6, 0.5, 0.36];
      cc.set([...pc, st + (r / 256) * 0.99], i * 4);
    }
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    g.attributes.position = base.attributes.position;
    g.attributes.normal = base.attributes.normal;
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4));
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4));
    g.setAttribute('aC', new THREE.InstancedBufferAttribute(cc, 4));
    g.instanceCount = n;
    const cx = Math.floor(k / 64) * 1000 + ox + 500,
      cz = (k % 64) * 1000 + oz + 500;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 40, cz), 760);
    const m = new THREE.Mesh(g, mat);
    m.castShadow = m.receiveShadow = true;
    m.userData.c = [cx, cz];
    group.add(m);
  }
  return group;
}

// ---------- ground
function flatMesh(polys, y, mat, uvs) {
  const p = [],
    id = [];
  for (const rings of polys) {
    const R = rings.map((r) => {
      const a = [];
      for (let i = 0; i < r.length; i += 2) a.push(new THREE.Vector2(r[i], r[i + 1]));
      return a;
    });
    const o = p.length / 3,
      T = THREE.ShapeUtils.triangulateShape(R[0], R.slice(1)),
      all = R.flat();
    for (const q of all) p.push(q.x, y, q.y);
    for (const t of T) {
      const [a, b, c] = t.map((i) => all[i]);
      (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0
        ? id.push(o + t[0], o + t[2], o + t[1])
        : id.push(o + t[0], o + t[1], o + t[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      new Float32Array(p.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setIndex(id);
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}
function walls(polys, y0, y1, mat) {
  const p = [],
    id = [];
  for (const rings of polys)
    for (const r of rings)
      for (let i = 0; i < r.length; i += 2) {
        const j = (i + 2) % r.length,
          o = p.length / 3;
        p.push(r[i], y0, r[i + 1], r[j], y0, r[j + 1], r[j], y1, r[j + 1], r[i], y1, r[i + 1]);
        id.push(o, o + 1, o + 2, o, o + 2, o + 3);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(id);
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
const std = (node, rough = 0.95) => {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: rough });
  m.colorNode = node;
  return m;
};
export function ribbon(pts, half, y, mat, closed) {
  const p = [],
    uv = [],
    id = [],
    n = pts.length / 2;
  let d = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1),
      b = Math.min(n - 1, i + 1);
    let dx = pts[b * 2] - pts[a * 2],
      dz = pts[b * 2 + 1] - pts[a * 2 + 1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    if (i) d += Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
    p.push(
      pts[i * 2] - dz * half,
      y,
      pts[i * 2 + 1] + dx * half,
      pts[i * 2] + dz * half,
      y,
      pts[i * 2 + 1] - dx * half,
    );
    uv.push(half, d, -half, d);
    if (i) {
      const o = i * 2;
      id.push(o - 2, o - 1, o, o - 1, o + 1, o);
    }
  }
  return { p, uv, id };
}
export function ribbons(lines, half, y, mat) {
  const P = [],
    Q = [],
    I = [];
  for (const l of lines) {
    const r = ribbon(l, half, y),
      o = P.length / 3;
    for (const v of r.p) P.push(v);
    for (const v of r.uv) Q.push(v);
    for (const v of r.id) I.push(v + o);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(Q, 2));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      new Float32Array(P.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setIndex(I);
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  m.material.side = THREE.DoubleSide;
  return m;
}
export function makeGround(G, blocks, squares) {
  const g = new THREE.Group(),
    xz = positionWorld.xz,
    d = length(positionWorld.sub(cameraPosition)),
    near = float(1).sub(smoothstep(200, 900, d));
  const n1 = noise(xz.mul(0.012)),
    n2 = noise(xz.mul(0.11)),
    n3 = noise(xz.mul(0.9));
  const meadow = mix(mix(rgb('#5d8a3c'), rgb('#7fa04a'), n1), mix(rgb('#9a8a45'), rgb('#7f8a3f'), n1), uFall.mul(0.6));
  const grass = snowOn(meadow.mul(n2.mul(0.3).add(0.78)).mul(n3.mul(0.25).mul(near).add(0.9)), 0.95);
  // farms: strips that run right up to the city's edge
  const cell = floor(xz.div(vec2(620, 480))),
    rot = hash(cell),
    fu = mix(xz.x, xz.y, step(0.5, rot)),
    strip = floor(fu.div(mix(float(48), float(95), hash(cell.add(3))))),
    fh = hash(vec2(strip, rot.mul(97)));
  const crop = mix(
    mix(rgb('#b9a14d'), rgb('#7c9a3f'), step(0.3, fh)),
    mix(rgb('#5a7f36'), rgb('#d3bd6d'), step(0.8, fh)),
    step(0.55, fh),
  );
  const rows = sin(fu.mul(1.6)).mul(0.08).mul(near).add(1),
    hedge = step(abs(fract(fu.div(620)).sub(0.5)), 0.494);
  const farm = snowOn(
    mix(
      mix(rgb('#3d5f2c'), crop.mul(rows).mul(n2.mul(0.22).add(0.86)), hedge),
      mix(rgb('#8a9a45'), rgb('#9a8442'), uFall.mul(0.6)),
      smoothstep(5000, 26000, d).mul(0.6),
    ),
    0.92,
  );
  const forest = snowOn(
    mix(mix(rgb('#2f5a2c'), rgb('#47733a'), n2), mix(rgb('#a8542a'), rgb('#c48a35'), n2), uFall.mul(0.85)).mul(
      n1.mul(0.3).add(0.8),
    ),
    0.6,
  );
  const paveN = Fn(() => {
    const t = xz.div(2.4),
      j = max(step(0.97, fract(t.x.add(t.y))), step(0.97, fract(t.x.sub(t.y)))).mul(near);
    return snowOn(mix(rgb('#c9b596'), rgb('#d8c8ac'), n2).mul(float(1).sub(j.mul(0.18))), 0.5);
  })();
  const pave = Fn(() => {
    const t = xz.div(1.2),
      j = max(step(0.96, fract(t.x)), step(0.96, fract(t.y))).mul(float(1).sub(smoothstep(20, 90, d)));
    const bed = smoothstep(0.5, 0.56, noise(xz.mul(0.085).add(31)).add(n3.sub(0.5).mul(0.12)));
    return snowOn(
      mix(
        mix(rgb('#b9ab95'), rgb('#cabda8'), n2).mul(float(1).sub(j.mul(0.22))),
        meadow.mul(n3.mul(0.35).add(0.75)),
        bed.mul(0.92),
      ),
      0.55,
    );
  })();
  g.add(flatMesh(G.land, 0, std(farm)));
  g.add(flatMesh(G.gpark, 0.06, std(forest)));
  g.add(
    flatMesh(
      G.belt,
      0.06,
      std(mix(farm, forest, smoothstep(0.46, 0.54, noise(xz.mul(0.0019)).mul(0.8).add(n1.mul(0.2))))),
    ),
  );
  const pm = std(pave, 0.9),
    lp = fract(xz.div(24)).sub(0.5),
    pool = float(1).sub(smoothstep(0.02, 0.42, length(lp))),
    nf = smoothstep(500, 2200, d);
  pm.emissiveNode = vec3(1, 0.62, 0.3)
    .mul(U.uInteriorGlow.sub(0.5).max(0))
    .mul(mix(pool.mul(pool).mul(0.42).add(0.035), float(0.11), nf));
  g.add(flatMesh(G.limit, 0.14, pm));
  g.add(flatMesh(G.parks, 0.3, std(grass)));
  g.add(flatMesh(G.farm, 0.3, std(farm)));
  const tulip = step(0.8, noise(xz.mul(1.3)))
    .mul(step(0.52, noise(xz.mul(0.05).add(9))))
    .mul(uSpring)
    .mul(float(1).sub(smoothstep(300, 1200, d))); // drifts of tulips and wildflowers
  const meadowWild = snowOn(
    mix(
      mix(rgb('#6d8f3f'), rgb('#3f6a32'), smoothstep(0.35, 0.65, noise(xz.mul(0.045)))),
      rgb('#b08a3e'),
      uFall.mul(0.45),
    ).mul(n3.mul(0.3).add(0.8)),
    0.9,
  );
  g.add(flatMesh(G.wild, 0.31, std(mix(meadowWild, mix(rgb('#d9355a'), rgb('#f2c23a'), n1), tulip))));
  const wu = abs(attribute('uv', 'vec2').x),
    bank = smoothstep(3, 4.6, wu.add(n2.mul(1.4))),
    sm = std(
      mix(mix(rgb('#1d4f57'), rgb('#dfe8ee'), uSnow), mix(rgb('#8b8468'), meadowWild, step(4.2, wu)), bank),
      0.2,
    );
  sm.roughnessNode = mix(float(0.12), float(0.95), bank);
  sm.polygonOffset = true;
  sm.polygonOffsetFactor = -1;
  g.add(ribbons(G.streams, 5, 0.33, sm));
  g.add(flatMesh(blocks, 0.26, std(grass)));
  g.add(flatMesh(squares, 0.27, std(paveN)));
  g.add(walls(G.land, -7, 0.14, std(snowOn(mix(rgb('#9b8f7d'), rgb('#b3a892'), n3), 0.3))));
  // water, and ice in winter
  const w = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
  const wave = (p) =>
      sin(p.x.mul(0.21).add(time.mul(0.9)))
        .add(sin(p.y.mul(0.27).sub(time.mul(0.7)).add(p.x.mul(0.08))))
        .add(noise(p.mul(0.35).add(time.mul(0.35))).mul(2.4)),
    e = 0.8;
  const fade = float(1)
    .sub(smoothstep(300, 2600, d))
    .mul(float(1).sub(uSnow))
    .mul(0.055)
    .add(0.004);
  const h0 = wave(xz),
    hx = wave(xz.add(vec2(e, 0))),
    hz = wave(xz.add(vec2(0, e)));
  w.normalNode = transformNormalToView(vec3(h0.sub(hx).mul(fade), 1, h0.sub(hz).mul(fade)).normalize());
  w.colorNode = mix(
    mix(rgb('#0d3a4c'), rgb('#17596a'), noise(xz.mul(0.0016))),
    mix(rgb('#b8cfdc'), rgb('#e8eff4'), smoothstep(0.35, 0.7, n1.add(n2.mul(0.3)))),
    uSnow,
  );
  w.roughnessNode = mix(float(0.14), float(0.5), uSnow);
  const wm = new THREE.Mesh(new THREE.PlaneGeometry(120000, 120000).rotateX(-Math.PI / 2), w);
  wm.position.y = -3.2;
  wm.receiveShadow = true;
  g.add(wm);
  // far country, so the world has a horizon
  const ring = new THREE.Mesh(new THREE.RingGeometry(11500, 90000, 4, 1).rotateX(-Math.PI / 2), std(farm)); // replaced by a frame below
  const fr = [-23000, -14500, 23000, 22000],
    K = 60000,
    F = [
      [
        [-K, -K, K, -K, K, K, -K, K],
        [fr[0], fr[1], fr[0], fr[3], fr[2], fr[3], fr[2], fr[1]],
      ],
    ];
  g.add(flatMesh(F, -0.05, std(mix(farm, forest, smoothstep(0.45, 0.55, noise(xz.mul(0.0011)))))));
  return g;
}
export function tramMaterial() {
  const u = attribute('uv', 'vec2').x,
    a = abs(u),
    xz = positionWorld.xz,
    d = length(positionWorld.sub(cameraPosition)),
    nr = float(1).sub(smoothstep(500, 1800, d));
  const rail = (o) => step(abs(a.sub(o)), 0.07),
    r = max(rail(1.05), rail(2.55)).mul(nr);
  const gr = snowOn(mix(rgb('#5f8c3e'), rgb('#79a04c'), noise(xz.mul(0.4))), 0.7),
    cyc = rgb('#a34a35'),
    pv = snowOn(rgb('#c6b9a3'), 0.5);
  const c = mix(mix(gr, pv, step(3.3, a)), cyc, step(3.9, a).mul(step(a, 5.6)));
  const line = step(abs(a.sub(4.75)), 0.06)
    .mul(step(0.5, fract(attribute('uv', 'vec2').y.div(4))))
    .mul(nr);
  const m = std(mix(mix(c, rgb('#5d6166'), r), vec3(0.9), line));
  m.polygonOffset = true;
  m.polygonOffsetFactor = -1;
  return m;
}

// ---------- trees
function treeGeo(lod) {
  const P = [],
    N = [],
    K = [],
    I = [],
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
export function makeTrees(D, G, treeBuf, B) {
  const [ox, oz] = D.o,
    tv = new DataView(treeBuf),
    T = [treeGeo(0), treeGeo(1), treeGeo(2)],
    group = new THREE.Group(),
    cells = new Map(),
    mat = treeMat(false);
  const lists = new Map(),
    push = (x, z, s, t) => {
      const k = Math.floor((x - ox) / 500) * 128 + Math.floor((z - oz) / 500);
      let a = lists.get(k);
      if (!a) lists.set(k, (a = []));
      a.push(x, z, s, t);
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
  let total = 0;
  for (const [k, l] of lists) {
    const cx = Math.floor(k / 128) * 500 + ox + 250,
      cz = (k % 128) * 500 + oz + 250,
      at = new THREE.InstancedBufferAttribute(new Float32Array(l), 4),
      pair = [];
    total += l.length / 4;
    // shuffle so that a thinned-out cell stays evenly planted
    const a = at.array;
    for (let i = a.length / 4 - 1; i > 0; i--) {
      const j = Math.floor(R() * (i + 1));
      for (let q = 0; q < 4; q++) {
        const t = a[i * 4 + q];
        a[i * 4 + q] = a[j * 4 + q];
        a[j * 4 + q] = t;
      }
    }
    for (const t of T) {
      const g = new THREE.InstancedBufferGeometry();
      for (const n of ['position', 'normal', 'leaf']) g.setAttribute(n, t.attributes[n]);
      g.setAttribute('aT', at);
      g.instanceCount = l.length / 4;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 5, cz), 375);
      const m = new THREE.Mesh(g, mat);
      m.castShadow = m.receiveShadow = true;
      m.visible = false;
      group.add(m);
      pair.push(m);
    }
    cells.set(k, { cx, cz, n: l.length / 4, pair });
  }
  group.userData = {
    cells,
    total,
    update(cam, q) {
      for (const c of cells.values()) {
        const d = Math.hypot(
            Math.max(0, Math.abs(cam.x - c.cx) - 250),
            Math.max(0, Math.abs(cam.z - c.cz) - 250),
            cam.y,
          ),
          l = d < 260 * q ? 0 : d < 1100 * q ? 1 : d < 12000 * q ? 2 : 3;
        for (let i = 0; i < 3; i++) c.pair[i].visible = i === l;
        c.pair[1].castShadow = d < 900 * q;
        c.pair[2].castShadow = false;
        c.pair[2].geometry.instanceCount = Math.round(c.n * (d > 6500 ? 0.4 : d > 3800 ? 0.7 : 1));
      }
    },
  };
  return group;
}

// ---------- bridges
export const arch = (L, k) => (k === 3 ? 1.9 : k === 2 ? 5.5 : Math.min(4.6, 1.4 + L * 0.035));
export function makeBridges(G) {
  const P = [],
    C = [],
    I = [],
    col = new THREE.Color(),
    quad = (a, b, c, d, h) => {
      const o = P.length / 3;
      P.push(...a, ...b, ...c, ...d);
      col.set(h);
      for (let i = 0; i < 4; i++) C.push(col.r, col.g, col.b);
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    };
  const beam = (a, b, w, h) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2],
      L = Math.hypot(dx, dy, dz) || 1,
      hx = Math.hypot(dx, dz) || 1e-6;
    let s = Math.hypot(dx, dz) < 0.01 ? [w, 0, 0] : [(-dz / hx) * w, 0, (dx / hx) * w],
      u = [((dy / L) * s[2]) / w - 0, 0, 0];
    u = [
      (dy / L) * (s[2] / w) - (dz / L) * 0,
      (dz / L) * (s[0] / w) - (dx / L) * (s[2] / w),
      (-dy / L) * (s[0] / w),
    ].map((v) => v * w);
    const q = (p, i, j) => [0, 1, 2].map((k) => p[k] + s[k] * i + u[k] * j),
      r = [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
      ];
    for (let i = 0; i < 4; i++) {
      const m = r[i],
        n = r[(i + 1) % 4];
      quad(q(a, ...m), q(b, ...m), q(b, ...n), q(a, ...n), h);
    }
  };
  for (const [x0, z0, x1, z1, k] of G.bridges) {
    const L = Math.hypot(x1 - x0, z1 - z0),
      nx = -(z1 - z0) / L,
      nz = (x1 - x0) / L,
      N = k === 3 ? 8 : Math.max(8, Math.min(60, (L / 7) | 0)),
      R = arch(L, k),
      w = k === 3 ? 1.5 : k === 2 ? 4 : 2.8,
      red = '#c23a26',
      deck = k === 3 ? '#a4402c' : '#b98a5c',
      rail = k === 3 ? red : k === 2 ? '#f4efe4' : k === 1 ? '#e8e2d4' : '#8d8272',
      at = (t, s, y) => [
        x0 + (x1 - x0) * t + nx * s,
        0.35 + R * Math.sin(Math.PI * t) + y,
        z0 + (z1 - z0) * t + nz * s,
      ];
    for (let i = 0; i < N; i++) {
      const a = i / N,
        b = (i + 1) / N;
      quad(at(a, w, 0), at(b, w, 0), at(b, -w, 0), at(a, -w, 0), deck);
      for (const s of [w, -w]) {
        quad(at(a, s, 0), at(b, s, 0), at(b, s, -0.7), at(a, s, -0.7), rail);
        beam(at(a, s, 1.15), at(b, s, 1.15), 0.07, rail);
        beam(at(a, s, 0), at(a, s, 1.2), 0.06, rail);
      }
      quad(at(a, w, -0.7), at(b, w, -0.7), at(b, -w, -0.7), at(a, -w, -0.7), rail);
      if (k === 0) {
        const u = (t) => Math.max(-6, -0.7 - 7 * Math.pow(Math.abs(t * 2 - 1), 2.4));
        for (const s of [w, -w]) quad(at(a, s, -0.6), at(b, s, -0.6), at(b, s, u(b)), at(a, s, u(a)), '#a99c86');
        quad(at(a, w, u(a)), at(b, w, u(b)), at(b, -w, u(b)), at(a, -w, u(a)), '#8f8371');
      }
    }
    if (k === 1 || k === 2) {
      const n = Math.max(1, Math.round(L / (k === 2 ? 170 : 60)) - (L < 60 ? 0 : 1));
      for (let i = 1; i <= n; i++) {
        const t = i / (n + 1);
        if (k === 1) {
          for (const s of [w * 0.6, -w * 0.6])
            beam(at(t, s, -0.6), [at(t, s, 0)[0], -7, at(t, s, 0)[2]], 0.5, '#b9ae9b');
        } else {
          const top = at(t, 0, 34);
          beam([top[0], -7, top[2]], at(t, 0, -0.6), 1.1, '#d9d2c4');
          for (const s of [w + 0.4, -w - 0.4]) beam(at(t, s, -0.6), top, 0.45, '#f4efe4');
          for (let c = 1; c <= 6; c++)
            for (const g of [-1, 1])
              for (const s of [w, -w]) {
                const tt = t + (g * c * 12.5) / L;
                if (tt > 0 && tt < 1) beam(top, at(tt, s, 0.1), 0.07, '#ffffff');
              }
        }
      }
    }
  }
  for (const p of G.tbridges) {
    let d = 0,
      nxt = 18;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2],
        az = p[i - 1],
        bx = p[i],
        bz = p[i + 1],
        L = Math.hypot(bx - ax, bz - az) || 1,
        nx = (-(bz - az) / L) * 6.7,
        nz = ((bx - ax) / L) * 6.7;
      for (const s of [1, -1]) {
        quad(
          [ax + nx * s, 1.3, az + nz * s],
          [bx + nx * s, 1.3, bz + nz * s],
          [bx + nx * s, -1.5, bz + nz * s],
          [ax + nx * s, -1.5, az + nz * s],
          '#6fa592',
        );
      }
      quad(
        [ax + nx, -1.4, az + nz],
        [bx + nx, -1.4, bz + nz],
        [bx - nx, -1.4, bz - nz],
        [ax - nx, -1.4, az - nz],
        '#4f6f66',
      );
      for (; nxt < d + L; nxt += 42) {
        const t = (nxt - d) / L,
          x = ax + (bx - ax) * t,
          z = az + (bz - az) * t;
        beam([x + nx * 0.7, -1.3, z + nz * 0.7], [x + nx * 0.7, -7, z + nz * 0.7], 1.1, '#a99c86');
        beam([x - nx * 0.7, -1.3, z - nz * 0.7], [x - nx * 0.7, -7, z - nz * 0.7], 1.1, '#a99c86');
      }
      d += L;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const m = new THREE.Mesh(
    g,
    new THREE.MeshStandardNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 }),
  );
  m.castShadow = m.receiveShadow = true;
  return m;
}
// ---------- playgrounds in the courtyards, stalls and cafe tables on the squares
export function makeLife(B) {
  const mk = (geo, node, L) => {
    const m = new THREE.InstancedMesh(geo, std(node, 0.7), L.length || 1),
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
    posts = [],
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
          if (R() < 0.2) continue;
          const u = i * 7,
            v = j * 7.5,
            px = x + u * Math.cos(a) - v * Math.sin(a),
            pz = z + u * Math.sin(a) + v * Math.cos(a);
          if (!B.inside(b, px, pz, 3)) continue;
          (R() < 0.55 ? stalls : brolly).push([px, pz, -a, 1, pick(R)]);
        }
    } else if (t < 3 && (t === 1 || R() < 0.45)) {
      if (!B.inside(b, x, z, t ? 8 : 19)) continue;
      const a = R() * 6.28;
      sand.push([x, z, a, 1, '#ecd9a8']);
      dome.push([x + 2.4, z + 1, a, 1, pick(R)]);
      slide.push([x - 2.4, z - 1, a, 1, pick(R)]);
    }
  }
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
  for (const m of g.children) m.material.colorNode = m.material.colorNode;
  return g;
}
// ---------- what fills each district's streets and squares
export function makeDistricts(G, B) {
  const g = new THREE.Group(),
    L = { cafe: [], bench: [], stall: [], hoop: [], ramp: [], frame: [], shelf: [] },
    bulbs = [],
    wires = [],
    C = ['#b8322c', '#f1e9d8', '#1f6b5e', '#dc9a2c', '#275d8c'];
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
        put = (l, u, v, c) => {
          const x = mx + u * Math.cos(a) - v * Math.sin(a),
            z = mz + u * Math.sin(a) + v * Math.cos(a);
          if (B.inside(b, x, z, 2.5)) l.push([x, z, -a, c]);
        };
      if (d === 3) {
        put(L.hoop, -9, 0, '#d9632f');
        put(L.ramp, 9, -4, '#c9c6be');
        put(L.ramp, 9, 7, '#c9c6be');
        put(L.frame, 0, 11, '#f2c14b');
      } else if (d === 5) {
        put(L.frame, 0, 4, '#c4262a');
        put(L.frame, 9, -5, '#1f7a68');
      } else if (d === 1 || d === 6) for (let k = -2; k < 3; k++) put(L.shelf, k * 4, 0, pick(C));
      for (let k = 0; k < 14; k++) put(L.bench, (R() - 0.5) * 34, (R() - 0.5) * 34, '#8a6238');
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
      if (((ax + bx) / 2 - mx) * nx + ((az + bz) / 2 - mz) * nz < 0) (nx = -nx), (nz = -nz);
      const yaw = Math.atan2(nx, nz),
        rate = [0.55, 0.4, 0.6, 0.25, 0.7, 0.22, 0.35, 0.4, 0.35, 0.12][d];
      if (!sq)
        for (let t = 4; t < l - 3; t += 4.2) {
          const x = ax + ((bx - ax) * t) / l,
            z = az + ((bz - az) * t) / l,
            o = R(),
            e = 1.55;
          if (o < rate)
            L.cafe.push([x + nx * e, z + nz * e, yaw, pick(d === 2 ? ['#7a2f5c', '#275d8c', '#1c1d22'] : C)]);
          else if (d === 0 && o < 0.82) L.stall.push([x + nx * 1.5, z + nz * 1.5, yaw, pick(C)]);
          else if (o > (d === 9 ? 0.6 : 0.86)) L.bench.push([x + nx * 1, z + nz * 1, yaw, '#8a6238']);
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
    mat = std(mix(tone.rgb, tint, tone.a), 0.75);
  for (const k in L) {
    const cells = new Map();
    for (const e of L[k]) {
      const id = Math.floor(e[0] / 400) + ',' + Math.floor(e[1] / 400);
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
  g.userData.count = Object.fromEntries(Object.entries(L).map(([k, l]) => [k, l.length]));
  return g;
}
// ---------- halls, baths, cinemas and roofed shopping streets by the stations
export function makeCulture(G) {
  const g = new THREE.Group(),
    M = new THREE.Matrix4(),
    S = new THREE.Vector3(),
    glow = U.uInteriorGlow,
    y = positionGeometry.y,
    put = (geo, mat, L) => {
      const m = new THREE.InstancedMesh(geo, mat, L.length || 1);
      L.forEach(([x, h, z, a, sx, sy, sz, c], i) => {
        M.makeRotationY(a)
          .scale(S.set(sx, sy, sz))
          .setPosition(x, h, z);
        m.setMatrixAt(i, M);
        m.setColorAt(i, new THREE.Color(c || '#fff'));
      });
      m.count = L.length;
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      g.add(m);
      return m;
    };
  const by = (k) => G.venues.filter((v) => k.includes(v[1])),
    pal = ['#c2452f', '#e9dcc0', '#2c5c63', '#d9a03c', '#8a3f4a', '#dfe6e4', '#f1ece0', '#3a3560', '#d8693f'],
    an = (v) => (v[2] * 13 + v[3] * 7) % 6.28;
  const front = std(
    mix(
      vec3(1),
      rgb('#22313a'),
      step(0.5, fract(positionGeometry.x.mul(9).add(positionGeometry.z.mul(9)))).mul(step(y, 0.1)),
    ),
    0.6,
  );
  front.emissiveNode = vec3(1, 0.72, 0.4)
    .mul(glow.sub(0.35).max(0))
    .mul(step(0.5, fract(positionGeometry.x.mul(9).add(positionGeometry.z.mul(9)))))
    .mul(step(y, 0.1))
    .mul(2.6);
  put(
    new THREE.CylinderGeometry(1, 1, 1, 28),
    front,
    by([2, 3]).map((v) => [v[2], 6.5, v[3], 0, v[4] * 0.8, 13, v[4] * 0.8, pal[v[1]]]),
  );
  put(
    new THREE.SphereGeometry(1, 28, 10, 0, 6.3, 0, 1.571),
    std(snowOn(rgb('#6fa592'), 0.6), 0.5),
    by([2, 3]).map((v) => [v[2], 13, v[3], 0, v[4] * 0.8, v[4] * 0.36, v[4] * 0.8]),
  );
  put(
    new THREE.BoxGeometry(1, 1, 1),
    front,
    by([0, 4, 6, 7, 8]).map((v) => [v[2], 7, v[3], an(v), v[4] * 1.35, 14, v[4] * 1.05, pal[v[1]]]),
  );
  const mq = new THREE.MeshStandardNodeMaterial({ roughness: 0.5 });
  mq.emissiveNode = vec3(1, 0.5, 0.22).mul(glow.sub(0.3).max(0)).mul(3);
  put(
    new THREE.BoxGeometry(1, 1, 1),
    mq,
    by([0, 4, 7, 8]).flatMap((v) => {
      const a = an(v),
        d = v[4] * 0.56;
      return [
        [v[2] + Math.sin(a) * d, 5, v[3] + Math.cos(a) * d, a, v[4] * 0.9, 1.6, 2.6, '#fff1d6'],
        [
          v[2] + Math.sin(a) * d * 0.98,
          13,
          v[3] + Math.cos(a) * d * 0.98,
          a,
          1.4,
          12,
          1.2,
          v[1] === 7 ? '#ff5fa2' : '#e2461d',
        ],
      ];
    }),
  );
  const gable = new THREE.CylinderGeometry(1, 1, 1, 3, 1)
    .rotateX(Math.PI / 2)
    .rotateZ((Math.PI / 2) * 0)
    .rotateY(0);
  put(
    new THREE.BoxGeometry(1, 1, 1),
    std(rgb('#8c6843'), 0.8),
    by([1]).map((v) => [v[2], 3, v[3], an(v), v[4] * 1.3, 6, v[4] * 0.95]),
  );
  put(
    gable,
    std(snowOn(rgb('#34444a')), 0.7),
    by([1]).map((v) => [v[2], 7.4, v[3], an(v), v[4] * 0.8, 3.6, v[4] * 1.05]),
  );
  put(
    new THREE.CylinderGeometry(0.8, 1.1, 1, 8),
    std(rgb('#a8472f'), 0.8),
    by([1]).map((v) => [v[2] + v[4] * 0.3, 9, v[3], 0, 1, 18, 1]),
  );
  const vault = (o = {}) =>
    new THREE.CylinderGeometry(1, 1, 1, 18, 1, !!o.open, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
  put(
    new THREE.CylinderGeometry(1, 1, 1, 24, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2),
    std(snowOn(mix(rgb('#c8d8dc'), rgb('#7f979e'), step(0.85, fract(positionGeometry.z.mul(8)))), 0.6), 0.3),
    by([5]).map((v) => [v[2], 0.3, v[3], an(v), v[4] * 0.75, 14, v[4] * 1.5]),
  );
  // arcades: a glazed vault on arches, open at both ends and lit at night
  const A = G.arcades,
    gl = new THREE.MeshStandardNodeMaterial({
      transparent: true,
      side: 2,
      roughness: 0.12,
      metalness: 0.1,
      depthWrite: false,
    });
  gl.colorNode = snowOn(vec3(0.78, 0.88, 0.9), 0.5);
  gl.opacityNode = float(0.3);
  gl.emissiveNode = vec3(1, 0.75, 0.42).mul(glow.sub(0.35).max(0)).mul(0.55);
  const roof = put(
    new THREE.CylinderGeometry(1, 1, 1, 14, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2),
    gl,
    A.map((a) => [a[0], 6.2, a[1], a[2], 5, 2.6, a[3]]),
  );
  roof.castShadow = false;
  const ribs = [],
    posts = [],
    lamps = [];
  for (const [x, z, a, l] of A)
    for (let t = -l / 2; t <= l / 2 + 0.1; t += l / Math.round(l / 7)) {
      const X = x + Math.sin(a) * t,
        Z = z + Math.cos(a) * t;
      ribs.push([X, 6.2, Z, a, 5, 2.6, 5, '#2f5a50']);
      for (const s of [-5, 5]) posts.push([X + Math.cos(a) * s, 3.1, Z - Math.sin(a) * s, a, 1, 6.2, 1, '#2f5a50']);
      lamps.push([X, 6.3, Z, a, 1, 1, 1]);
    }
  put(new THREE.TorusGeometry(1, 0.03, 5, 16, Math.PI), std(vec3(1), 0.5), ribs);
  put(new THREE.CylinderGeometry(0.1, 0.13, 1, 6), std(vec3(1), 0.5), posts);
  const lm = new THREE.MeshBasicNodeMaterial({ fog: false });
  lm.colorNode = mix(rgb('#d9452b'), vec3(1, 0.45, 0.2), 0.5).mul(glow.mul(2.4).add(0.4));
  put(new THREE.SphereGeometry(0.38, 8, 6).scale(1, 1.25, 1), lm, lamps).castShadow = false;
  return g;
}
// ---------- the airport, on its real runways
export function makeAirport(A) {
  const g = new THREE.Group(),
    u = attribute('uv', 'vec2'),
    tar = snowOn(mix(rgb('#4c5054'), rgb('#5d6165'), noise(positionWorld.xz.mul(0.05))), 0.15),
    rw = std(mix(tar, vec3(0.92), step(abs(u.x), 0.5).mul(step(0.45, fract(u.y.div(60))))), 0.9),
    tx = std(mix(tar, rgb('#c9a02c'), step(abs(u.x), 0.18)), 0.9);
  g.add(flatMesh(A.apron, 0.5, std(snowOn(rgb('#8d9092'), 0.2))));
  g.add(
    ribbons(
      A.taxi.map((t) => t[0]),
      11,
      0.54,
      tx,
    ),
  );
  for (const [p, w] of A.runway) g.add(ribbons([p], (w || 45) / 2, 0.6, rw));
  for (const [ring] of A.terminal) {
    const s = new THREE.Shape(ring.flatMap((v, i) => (i % 2 ? [] : [new THREE.Vector2(v, -ring[i + 1])])));
    const m = new THREE.Mesh(
      new THREE.ExtrudeGeometry(s, { depth: 15, bevelEnabled: false }).rotateX(-Math.PI / 2),
      std(
        mix(rgb('#dfe7e8'), rgb('#33505c'), step(0.4, fract(positionWorld.y.div(5))).mul(step(positionWorld.y, 14.5))),
        0.35,
      ),
    );
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  const big = A.terminal.map((r) => r[0]).sort((a, b) => b.length - a.length)[0];
  if (!big) return g;
  let cx = 0,
    cz = 0;
  for (let i = 0; i < big.length; i += 2) (cx += (big[i] / big.length) * 2), (cz += (big[i + 1] / big.length) * 2);
  g.userData.at = [cx, cz];
  const plane = [
      [new THREE.CapsuleGeometry(1.9, 30, 4, 10).rotateX(Math.PI / 2), 0, 4, 0],
      [new THREE.BoxGeometry(33, 0.4, 4.5), 0, 3.4, 0],
      [new THREE.BoxGeometry(12, 0.3, 2.6), 0, 5, -15],
      [new THREE.BoxGeometry(0.35, 6, 3.4), 0, 8, -15.5],
    ],
    N = 8,
    M = new THREE.Matrix4();
  for (const [q, x, y, z] of plane) {
    const m = new THREE.InstancedMesh(q.translate(x, y, z), std(y > 7 ? rgb('#c4161c') : vec3(0.94), 0.4), N);
    let n = 0;
    for (let i = 0; i < big.length && n < N; i += 2) {
      const dx = big[i] - cx,
        dz = big[i + 1] - cz,
        d = Math.hypot(dx, dz);
      if (d < 60 || (i / 2) % Math.max(1, Math.floor(big.length / 2 / N))) continue;
      M.makeRotationY(Math.atan2(-dx, -dz)).setPosition(big[i] + (dx / d) * 34, 0.5, big[i + 1] + (dz / d) * 34);
      m.setMatrixAt(n++, M);
    }
    m.count = n;
    m.castShadow = true;
    m.frustumCulled = false;
    g.add(m);
  }
  return g;
}
// ---------- people and bicycles: each walks its own segment, animated on the GPU
function figure(bike) {
  const P = [],
    N = [],
    K = [],
    add = (g, k, x, y, z) => {
      g = (g.index ? g.toNonIndexed() : g).translate(x, y, z);
      for (let i = 0; i < g.attributes.position.count; i++) {
        P.push(...['getX', 'getY', 'getZ'].map((f) => g.attributes.position[f](i)));
        N.push(...['getX', 'getY', 'getZ'].map((f) => g.attributes.normal[f](i)));
        K.push(k);
      }
    };
  const y = bike ? 0.45 : 0;
  add(new THREE.BoxGeometry(0.42, 0.62, 0.26), 0, 0, 1.1 + y, 0);
  add(new THREE.IcosahedronGeometry(0.15, 0), 1, 0, 1.58 + y, 0);
  if (bike) {
    add(new THREE.BoxGeometry(0.16, 0.8, 0.3), 2, 0, 0.85, 0);
    for (const s of [-1, 1])
      add(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 10).rotateZ(Math.PI / 2), 3, 0, 0.35, s * 0.55);
    add(new THREE.BoxGeometry(0.05, 0.05, 1.1), 0, 0, 0.72, 0);
    add(new THREE.BoxGeometry(0.5, 0.04, 0.04), 3, 0, 1.05, -0.45);
  } else {
    add(new THREE.BoxGeometry(0.15, 0.8, 0.18), 2, -0.11, 0.4, 0);
    add(new THREE.BoxGeometry(0.15, 0.8, 0.18), 4, 0.11, 0.4, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(K, 1));
  return g;
}
const FIG = [figure(false), figure(true)];
export { FIG };
function crowdMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.85 }),
    S = attribute('aS', 'vec4'),
    Q = attribute('aQ', 'vec4'),
    part = attribute('part', 'float'),
    p = positionGeometry; // ax az bx bz | speed phase colour y
  const d = S.zw.sub(S.xy),
    L = max(length(d), 0.01),
    tr = fract(uClock.mul(Q.x).div(L.mul(2)).add(Q.y)).mul(2),
    back = step(1, tr),
    t = mix(tr, float(2).sub(tr), back),
    dir = d.div(L).mul(float(1).sub(back.mul(2)));
  const leg = select(part.equal(2), float(1), select(part.equal(4), float(-1), float(0)))
    .mul(sin(uClock.mul(Q.x).mul(4).add(Q.y.mul(50))))
    .mul(max(float(0.8).sub(p.y), 0))
    .mul(0.55)
    .mul(step(Q.x, 2.4));
  const lz = p.z.add(leg),
    wpos = S.xy.add(d.mul(t)),
    side = vec2(dir.y.negate(), dir.x);
  const on = step(uNearFolk.z, length(wpos.sub(uNearFolk.xy))),
    lx = p.x.mul(on),
    lk = lz.mul(on);
  m.positionNode = vec3(
    wpos.x.sub(dir.x.mul(lk)).add(side.x.mul(lx)),
    p.y.mul(on).add(Q.w),
    wpos.y.sub(dir.y.mul(lk)).add(side.y.mul(lx)),
  );
  const c = Q.z,
    shirt = mix(
      mix(rgb('#b8322c'), rgb('#e9e2d2'), step(0.2, c)),
      mix(
        mix(rgb('#23577d'), rgb('#e0a02f'), step(0.6, c)),
        mix(rgb('#3c6e47'), rgb('#2c2f38'), step(0.9, c)),
        step(0.75, c),
      ),
      step(0.4, c),
    );
  const skin = mix(rgb('#e0b08c'), rgb('#6b4430'), fract(c.mul(9.7)));
  m.colorNode = varying(
    select(part.equal(0), shirt, select(part.equal(1), skin, select(part.equal(3), rgb('#1c1d20'), rgb('#2f3640')))),
  );
  return m;
}
let CM;
export function crowd(segs, bike) {
  // segs: flat [ax,az,bx,bz,speed,phase,colour,y]
  CM ??= crowdMaterial();
  const n = segs.length / 8,
    a = new Float32Array(n * 4),
    b = new Float32Array(n * 4),
    sp = new THREE.Box3();
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 4; k++) {
      a[i * 4 + k] = segs[i * 8 + k];
      b[i * 4 + k] = segs[i * 8 + 4 + k];
    }
  for (let i = 0; i < n; i++)
    sp.expandByPoint(new THREE.Vector3(a[i * 4], 0, a[i * 4 + 1])).expandByPoint(
      new THREE.Vector3(a[i * 4 + 2], 0, a[i * 4 + 3]),
    );
  const g = new THREE.InstancedBufferGeometry(),
    t = FIG[bike ? 1 : 0];
  for (const k of ['position', 'normal', 'part']) g.setAttribute(k, t.attributes[k]);
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4));
  g.setAttribute('aQ', new THREE.InstancedBufferAttribute(b, 4));
  g.instanceCount = n;
  g.boundingSphere = sp.getBoundingSphere(new THREE.Sphere());
  const m = new THREE.Mesh(g, CM);
  m.castShadow = true;
  return m;
}
export { rgb, noise, hash, std, snowOn, flatMesh };

// lots near a point as [x, z, sin, cos, half length, half depth], for walking into walls
export function lotsNear(D, buf, x, z, R) {
  const v = new DataView(buf),
    [ox, oz] = D.o,
    out = [],
    a = (x - R - ox) * 2,
    b = (x + R - ox) * 2,
    c = (z - R - oz) * 2,
    d = (z + R - oz) * 2;
  for (let o = 0; o + 14 <= v.byteLength; o += 14) {
    const X = v.getUint16(o, true);
    if (X < a || X > b) continue;
    const Z = v.getUint16(o + 2, true);
    if (Z < c || Z > d) continue;
    const an = (v.getUint16(o + 6, true) / 65535) * Math.PI * 2;
    out.push([X / 2 + ox, Z / 2 + oz, Math.sin(an), Math.cos(an), v.getUint8(o + 4) / 8, v.getUint8(o + 5) / 8]);
  }
  return out;
}
