import {
  attribute,
  float,
  fract,
  length,
  max,
  mix,
  positionGeometry,
  select,
  sin,
  step,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { COAT, dress, HAT, ink, seedOf } from '../core/wardrobe.js';
import { SHADOW_LAYER, unpacked } from './people.js';
import { rgb } from './tsl.js';
import { cityUniforms, uClock, uNearFolk, uSnow } from './uniforms.js';

const [TOP, SKIN, HAIR, LEFT, RIGHT, ARM_L, ARM_R, WHEEL, FRAME] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const FRAMES = ['#1f6b5e', '#b8322c', '#23577d', '#e0a02f', '#2c2f38', '#d8d2c4'].map(ink);

function figure(bike, shade) {
  const [P, N, K] = [[], [], []];
  const add = (geometry, part) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.computeVertexNormals();
    P.push(...g.attributes.position.array);
    N.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) K.push(part);
  };
  const limb = (from, to, wide, end, sides, part) => {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)];
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize());
    const g = new THREE.CylinderGeometry(wide, end, a.distanceTo(b), sides, 1, true);
    add(g.applyQuaternion(turn).translate(...a.add(b).multiplyScalar(0.5)), part);
  };
  const up = bike ? 0.2 : 0;
  const close = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('part', new THREE.Float32BufferAttribute(K, 1));
    return g;
  };
  if (shade) {
    limb([0, 1.7 + up, 0], [0, 0.03, 0], 0.17, 0.12, 3, TOP);
    if (bike) limb([0, 0.68, 0.9], [0, 0.68, -0.9], 0.3, 0.3, 3, FRAME);
    return close();
  }
  const lean = bike ? 0.16 : 0;
  add(
    new THREE.CylinderGeometry(0.21, 0.17, 0.58, 5, 1)
      .scale(1, 1, 0.62)
      .rotateX(bike ? 0.25 : 0)
      .translate(0, 1.16 + up, -lean),
    TOP,
  );
  const head = new THREE.ConeGeometry(0.115, 0.17, 5, 1, true);
  add(
    head
      .clone()
      .rotateX(Math.PI)
      .translate(0, 1.55 + up, -lean * 1.6),
    SKIN,
  );
  add(head.translate(0, 1.7 + up, -lean * 1.5), HAIR);
  if (bike) {
    for (const [side, part, drop] of [
      [-1, LEFT, 0.42],
      [1, RIGHT, 0.6],
    ]) {
      limb([side * 0.09, 1.02, 0.24], [side * 0.11, drop + 0.3, -0.08], 0.095, 0.06, 3, part);
      limb([side * 0.11, drop + 0.3, -0.08], [side * 0.11, drop - 0.2, 0.12], 0.065, 0.045, 3, part);
      limb([side * 0.21, 1.6, -0.12], [side * 0.24, 1.08, -0.3], 0.05, 0.035, 3, TOP);
    }
    for (const z of [-0.58, 0.58])
      add(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 8, 1).rotateZ(Math.PI / 2).translate(0, 0.35, z), WHEEL);
    limb([0, 0.98, 0.28], [0, 0.35, 0.1], 0.03, 0.03, 3, FRAME);
    limb([0, 0.85, -0.42], [0, 0.35, 0.1], 0.03, 0.03, 3, FRAME);
  } else {
    limb([-0.1, 0.92, 0], [-0.1, 0.02, 0], 0.095, 0.06, 4, LEFT);
    limb([0.1, 0.92, 0], [0.1, 0.02, 0], 0.095, 0.06, 4, RIGHT);
    limb([-0.21, 1.42, 0], [-0.26, 0.84, 0], 0.055, 0.035, 3, ARM_L);
    limb([0.21, 1.42, 0], [0.26, 0.84, 0], 0.055, 0.035, 3, ARM_R);
  }
  return close();
}

const FIGURES = [figure(false), figure(true)];
const SHADES = [figure(false, true), figure(true, true)];

function crowdMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.85 });
  const S = attribute('aS', 'vec4');
  const Q = attribute('aQ', 'vec4');
  const part = attribute('part', 'float');
  const p = positionGeometry;
  const d = S.zw.sub(S.xy);
  const L = max(length(d), 0.01);
  const tr = fract(uClock.mul(Q.x).div(L.mul(2)).add(Q.y)).mul(2);
  const back = step(1, tr);
  const t = mix(tr, float(2).sub(tr), back);
  const dir = d.div(L).mul(float(1).sub(back.mul(2)));
  const is = (k) => float(part.equal(k));
  const stride = sin(uClock.mul(Q.x).mul(4).add(Q.y.mul(50)))
    .mul(step(Q.x, 2.4))
    .mul(step(0.1, Q.x));
  const swing = is(LEFT)
    .sub(is(RIGHT))
    .mul(max(float(0.92).sub(p.y), 0))
    .mul(0.42)
    .add(
      is(ARM_R)
        .sub(is(ARM_L))
        .mul(max(float(1.42).sub(p.y), 0))
        .mul(0.4),
    )
    .mul(stride);
  const wpos = S.xy.add(d.mul(t));
  const side = vec2(dir.y.negate(), dir.x);
  const on = step(uNearFolk.z, length(wpos.sub(uNearFolk.xy)));
  const lx = p.x.mul(on);
  const lk = p.z.add(swing).mul(on);
  m.positionNode = vec3(
    wpos.x.sub(dir.x.mul(lk)).add(side.x.mul(lx)),
    p.y.mul(on).add(Q.w),
    wpos.y.sub(dir.y.mul(lk)).add(side.y.mul(lx)),
  );
  const inks = attribute('aInk', 'vec4');
  const c = varying(
    select(
      part.equal(SKIN),
      unpacked(inks.w),
      select(
        part.equal(HAIR),
        unpacked(inks.z),
        select(
          part.equal(LEFT).or(part.equal(RIGHT)),
          unpacked(inks.y),
          select(part.equal(WHEEL), rgb('#1c1d20'), select(part.equal(FRAME), unpacked(Q.z), unpacked(inks.x))),
        ),
      ),
    ),
  );
  m.colorNode = c;
  m.emissiveNode = c
    .mul(vec3(1, 0.74, 0.46))
    .mul(cityUniforms.uInteriorGlow.pow(1.5))
    .mul(0.12);
  return m;
}

let CM;

export function crowd(segs, bike, cast) {
  CM ??= crowdMaterial();
  const n = segs.length / 8;
  const winter = uSnow.value > 0.5;
  const [a, b, inks] = [new Float32Array(n * 4), new Float32Array(n * 4), new Float32Array(n * 4)];
  const around = new THREE.Box3();
  for (let i = 0; i < n; i++) {
    const [ax, az, bx, bz, speed, phase, paint, y] = segs.slice(i * 8, i * 8 + 8);
    const look = dress(cast, seedOf(segs, i * 8), { who: bike || speed > 2.4 ? 'rider' : 'anyone' });
    a.set([ax, az, bx, bz], i * 4);
    b.set([speed, phase, FRAMES[(paint * 6) | 0], y], i * 4);
    inks.set(
      [
        winter && look.worn & COAT ? look.coat : look.top,
        look.bottom,
        winter && look.worn & HAT ? look.hat : look.hair,
        cast[look.who].skin,
      ],
      i * 4,
    );
    around.expandByPoint(new THREE.Vector3(ax, 0, az)).expandByPoint(new THREE.Vector3(bx, 0, bz));
  }
  const each = { aS: a, aQ: b, aInk: inks };
  for (const k in each) each[k] = new THREE.InstancedBufferAttribute(each[k], 4);
  const [m, shade] = [FIGURES, SHADES].map((shapes) => {
    const g = new THREE.InstancedBufferGeometry();
    const all = { ...shapes[bike ? 1 : 0].attributes, ...each };
    for (const k in all) g.setAttribute(k, all[k]);
    g.instanceCount = n;
    g.boundingSphere = around.getBoundingSphere(new THREE.Sphere());
    return new THREE.Mesh(g, CM);
  });
  shade.castShadow = true;
  shade.layers.set(SHADOW_LAYER);
  return m.add(shade);
}
