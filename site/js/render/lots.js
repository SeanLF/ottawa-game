import {
  abs,
  attribute,
  cameraPosition,
  Fn,
  float,
  floor,
  fract,
  fwidth,
  length,
  max,
  min,
  mix,
  positionGeometry,
  positionWorld,
  select,
  smoothstep,
  step,
  transformNormalToView,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { chance, choose } from '../core/lots.js';
import { hash, noise, rgb } from './tsl.js';
import { cityUniforms as U, uFall, uSnow } from './uniforms.js';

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

const KIND = { 'brick-tower': 24, 'timber-tower': 25, 'glass-tower': 26 };
const CIVIC = 28;
const ROOF = { mansard: 3.4, gable: 4, hip: 3, shed: 2, saw: 2.4 };

export function makeBuildings(lots, fabrics) {
  const base = lotTemplate(),
    [ox, oz] = lots.origin,
    group = new THREE.Group(),
    col = new THREE.Color();
  const colours = fabrics.map((f) => f.colours.map((h) => col.set(h).toArray()));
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
    _dist = length(positionWorld.sub(cameraPosition));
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
  for (const [k, from, n] of lots.cells) {
    const a = new Float32Array(n * 4),
      b = new Float32Array(n * 4),
      cc = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const o = from + i,
        f = fabrics[lots.fabric[o]],
        roof = ROOF[choose(f.roof, chance(o, 1))] ?? 0,
        paint = colours[lots.fabric[o]],
        kind = (lots.use[o] === 9 ? CIVIC : (KIND[f.id] ?? 16)) + (lots.use[o] === 0 ? 128 : 0);
      a.set([lots.x[o], lots.z[o], lots.sin[o], lots.cos[o]], i * 4);
      b.set([lots.l[o], lots.d[o], lots.floors[o] * f.storey + 0.8, roof], i * 4);
      cc.set([...paint[Math.floor(chance(o, 2) * paint.length)], kind + (lots.seed[o] / 256) * 0.99], i * 4);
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
