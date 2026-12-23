import * as THREE from 'three/webgpu';
import { vec3, positionGeometry, step, fract, mix, length } from 'three/tsl';
import { lineOf, lineAt } from '../core/geom.js';
import { rgb } from './tsl.js';
import { cityUniforms } from './uniforms.js';

export function makeTraffic(G, clock) {
  const group = new THREE.Group();
  const lines = G.trams.map((t) => lineOf(t.p)),
    fleet = [];
  lines.forEach((l, i) => {
    const n = Math.max(2, Math.round(l.len / 700));
    for (let k = 0; k < n; k++) fleet.push({ l, i, s: (k / n) * l.len * 2 });
  });
  const MOD = 4,
    tg = new THREE.BoxGeometry(2.5, 3.1, 8, 1, 1, 1),
    tm = new THREE.MeshStandardNodeMaterial({ roughness: 0.35, metalness: 0.1 }),
    tp = positionGeometry,
    band = step(0.05, tp.y)
      .mul(step(tp.y, 1.1))
      .mul(step(1.2, tp.x.abs().max(tp.z.abs().sub(2.75))));
  tm.colorNode = mix(mix(rgb('#c4161c'), rgb('#f4efe6'), step(1.15, tp.y)), rgb('#1d2a33'), band);
  tm.emissiveNode = vec3(1, 0.82, 0.55).mul(band).mul(cityUniforms.uInteriorGlow.sub(0.4).max(0)).mul(1.6);
  const trams = new THREE.InstancedMesh(tg, tm, fleet.length * MOD);
  trams.castShadow = true;
  trams.frustumCulled = false;
  group.add(trams);
  const M4 = new THREE.Matrix4(),
    o1 = {},
    o2 = {};
  const tramPos = (f, t, k, o) => {
    const T = 2 * f.l.len,
      u = (f.s + t * 9) % T,
      d = u < f.l.len ? u : T - u,
      dir = u < f.l.len ? 1 : -1;
    lineAt(f.l, d - dir * (k - 1.5) * 8.3, o);
    o.dir = dir;
    o.x -= o.dz * 1.8 * dir;
    o.z += o.dx * 1.8 * dir;
    return o;
  };
  function moveTrams(t, c) {
    let n = 0;
    const r = Math.min(6000, 1500 + c.y * 3);
    for (const f of fleet) {
      tramPos(f, t, 1.5, o1);
      if (Math.abs(o1.x - c.x) > r || Math.abs(o1.z - c.z) > r) continue;
      for (let k = 0; k < MOD; k++) {
        tramPos(f, t, k, o2);
        const a = Math.atan2(o2.dx, o2.dz);
        M4.makeRotationY(a);
        M4.setPosition(o2.x, 2.05, o2.z);
        trams.setMatrixAt(n++, M4);
      }
    }
    trams.count = n;
    trams.instanceMatrix.needsUpdate = true;
  }
  // ambulances and fire engines share the grass tracks
  const EM = 60,
    eg = new THREE.BoxGeometry(2.3, 2.7, 6.4),
    em = new THREE.MeshStandardNodeMaterial({ roughness: 0.4 }),
    stripe = step(-0.35, tp.y).mul(step(tp.y, 0.15)),
    flash = step(1.2, tp.y).mul(step(1.2, tp.z));
  em.colorNode = mix(
    mix(rgb('#f6f4ee'), rgb('#e2461d'), stripe),
    rgb('#1d2a33'),
    step(0.25, tp.y).mul(step(tp.y, 1)).mul(step(1.4, tp.z)),
  );
  em.emissiveNode = vec3(0.1, 0.35, 1)
    .mul(flash)
    .mul(step(0.5, fract(clock.mul(2.4))))
    .mul(9);
  const emer = new THREE.InstancedMesh(eg, em, EM);
  emer.castShadow = true;
  emer.frustumCulled = false;
  group.add(emer);
  const calls = Array.from({ length: EM }, (_, i) => ({ l: lines[i % lines.length], s: i * 977 }));
  function moveCalls(t, first) {
    calls.forEach((c, i) => {
      const T = 2 * c.l.len,
        u = (c.s + t * 13) % T,
        d = u < c.l.len ? u : T - u,
        dir = u < c.l.len ? 1 : -1;
      if (i === 0 && first) {
        M4.makeRotationY(first.yaw);
        M4.setPosition(first.x, 1.95, first.z);
      } else {
        lineAt(c.l, d, o2);
        M4.makeRotationY(Math.atan2(o2.dx * dir, o2.dz * dir));
        M4.setPosition(o2.x, 1.95, o2.z);
      }
      emer.setMatrixAt(i, M4);
    });
    emer.instanceMatrix.needsUpdate = true;
  }
  return { group, lines, fleet, cars: MOD, tramPos, moveTrams, moveCalls };
}
