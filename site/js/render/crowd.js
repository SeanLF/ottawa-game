import * as THREE from 'three/webgpu';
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
import { uNearFolk, uClock } from './uniforms.js';
import { flatMesh } from './meshes.js';
import { hash, noise, rgb, snowOn, std } from './tsl.js';

export function figure(bike) {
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

export function crowdMaterial() {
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
