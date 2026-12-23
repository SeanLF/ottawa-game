import { fract, mix, positionGeometry, step, vec3 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { lineAt, lineOf } from '../core/geom.js';
import { END, framesOf, poseAt, railAt, SPEED } from '../core/tramway.js';
import { makePassengers } from './passengers.js';
import { makeTramMeshes } from './trams.js';
import { rgb } from './tsl.js';

const APART = 700;
const { hypot, max, min, round } = Math;

export function makeTraffic(G, clock, tram, folk) {
  const group = new THREE.Group();
  const { spec } = tram;
  const nearest = ({ x, z }) =>
    G.hubs.reduce((a, h) => (hypot(h[1] - x, h[2] - z) < hypot(a[1] - x, a[2] - z) ? h : a))[0];
  const lines = G.trams.map(({ p }) => {
    const line = lineOf(p);
    return { ...line, to: [END, line.len - END].map((d) => nearest(lineAt(line, d, {}))) };
  });
  const words = [...new Set(lines.flatMap(({ to }) => to))];
  const fleet = lines.flatMap((l, i) => {
    const n = max(2, round(l.len / APART));
    return Array.from({ length: n }, (_, k) => ({
      l,
      i,
      s: (k / n) * l.len * 2,
      seed: i * 61 + k,
      doors: 0,
      v: SPEED,
    }));
  });
  const meshes = makeTramMeshes(tram, words, fleet.length);
  const passengers = makePassengers(folk, spec);
  group.add(meshes.group);
  let shown = [];

  const poseOf = (f, t) => poseAt(f.l.len, f.s + t * SPEED);
  const middle = (f, t) => railAt(f.l, poseOf(f, t), 0);
  function at(f, t) {
    const pose = poseOf(f, t);
    return { pose, frames: framesOf(f.l, pose, spec) };
  }
  function moveTrams(t, c) {
    const r = min(6000, 1500 + c.y * 3);
    shown = [];
    for (const f of fleet) {
      const { x, z } = middle(f, t);
      if (Math.abs(x - c.x) > r || Math.abs(z - c.z) > r) continue;
      const { pose, frames } = at(f, t);
      const sign = words.indexOf(f.l.to[pose.dir > 0 ? 1 : 0]);
      shown.push(Object.assign(f, { frames, sign, dir: pose.dir, far: hypot(x - c.x, z - c.z, c.y) }));
    }
    shown.sort((a, b) => a.far - b.far);
    meshes.draw(shown);
  }
  const M4 = new THREE.Matrix4();
  const o2 = {};
  const tp = positionGeometry;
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
  return {
    ...{ group, lines, fleet, spec, passengers, at, middle, poseOf, moveTrams, moveCalls },
    seat: (dt, eye) => passengers.draw(dt, shown, eye),
  };
}
