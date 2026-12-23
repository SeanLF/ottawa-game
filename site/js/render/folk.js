import * as THREE from 'three/webgpu';
import { gait } from '../core/actor.js';
import { ink, seedOf } from '../core/wardrobe.js';
import { bikeGeometry, boxGeometry, farBikeGeometry } from './bikes.js';
import { makePeople, SHADOW_LAYER } from './people.js';
import { uNearFolk } from './uniforms.js';

const PAINT = ['#1f6b5e', '#b8322c', '#23577d', '#e0a02f', '#2c2f38', '#d8d2c4'].map((c) => new THREE.Color(c));
const GUESTS = 42;
const BIKES = 200;
const CLOSE = 45;
const METRES_A_RADIAN = 0.75;
const REAR = 0.58;
const { hypot, min, sin, cos, atan2, PI } = Math;
const smooth = (t) => t * t * (3 - 2 * t);

function along([ax, az, bx, bz, v, phase], t, bike, out) {
  const [dx, dz] = [bx - ax, bz - az];
  const length = Math.max(0.01, hypot(dx, dz));
  const run = (((t * v) / (length * 2) + phase) % 1) * 2 * length;
  const ahead = atan2(dx, dz);
  const u = (run < length ? run : 2 * length - run) / length;
  const bend = min(bike ? 2.4 : 0.6, length * 0.3);
  let turn = run < length ? 0 : PI;
  let bent = 0;
  if (Math.abs(run - length) < bend) bent = (run - length + bend) / (2 * bend);
  else if (run < bend) bent = 1 + (run + bend) / (2 * bend);
  else if (run > 2 * length - bend) bent = 1 + (run - 2 * length + bend) / (2 * bend);
  if (bent) turn = PI * (Math.floor(bent) + smooth(bent % 1));
  out.yaw = ahead + (v ? turn : run < length ? 0 : PI);
  const side = v ? min(bike ? 0.5 : 0.34, length * 0.1) : 0;
  out.x = ax + dx * u - cos(out.yaw) * side;
  out.z = az + dz * u + sin(out.yaw) * side;
  out.lean = bike && bent ? sin(PI * (bent % 1)) * -0.16 : 0;
  out.length = length;
  return out;
}

function makeBikes(scene, many) {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 });
  const mesh = (geometry, count) => {
    const m = new THREE.InstancedMesh(geometry, material, count);
    m.count = 0;
    m.frustumCulled = false;
    for (let i = 0; i < count; i++) m.setColorAt(i, PAINT[0]);
    scene.add(m);
    return m;
  };
  const [near, far, shade] = [mesh(bikeGeometry(), 70), mesh(farBikeGeometry(), many), mesh(farBikeGeometry(), many)];
  shade.castShadow = true;
  shade.layers.set(SHADOW_LAYER);
  const all = [near, far, shade];
  return {
    begin() {
      for (const m of all) m.count = 0;
    },
    put(matrix, colour, distance) {
      for (const m of [distance < CLOSE && near.count < 70 ? near : far, shade]) {
        if (m.count >= m.instanceMatrix.count) continue;
        m.setColorAt(m.count, colour);
        m.setMatrixAt(m.count++, matrix);
      }
    },
    end() {
      for (const m of all) {
        m.visible = m.count > 0;
        m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
      }
    },
  };
}

export function makeFolk(scene, cam, kit, phone) {
  const people = makePeople(kit, phone ? { near: 16, middle: 90, reach: 18 } : { near: 60, middle: 340 });
  scene.add(people.group);
  const bikes = makeBikes(scene, BIKES);
  const boxes = new THREE.InstancedMesh(
    boxGeometry(),
    new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7 }),
    GUESTS,
  );
  boxes.count = 0;
  boxes.castShadow = true;
  boxes.frustumCulled = false;
  scene.add(boxes);
  const most = people.room - GUESTS;
  const view = new THREE.Frustum();
  const seen = new THREE.Matrix4();
  const ball = new THREE.Sphere(new THREE.Vector3(), 1.6);
  const root = new THREE.Object3D();
  const rigs = new Map();
  let segs = [];
  let drawn = [];
  let wait = 0;

  function born(s, at) {
    const beside = [];
    for (const { rig } of rigs.values()) if (hypot(rig.x - at.x, rig.z - at.z) < 6) beside.push(rig.look);
    const rig = kit.actor(s.seed, { beside, who: s.bike || s.a[4] > 2.4 ? 'rider' : 'anyone' });
    rig.x = at.x;
    rig.z = at.z;
    return { rig, whim: (s.seed * 7.13) % 1 };
  }
  function live(dt, t, s, at, { rig, whim }) {
    const v = s.a[4];
    const y = Math.max(s.a[7], -3.15);
    if (s.bike) {
      api.ride(rig, at.x, y, at.z, at.yaw, at.lean, (t * v) / METRES_A_RADIAN + s.a[5] * 9, PAINT[(s.a[6] * 6) | 0]);
      return;
    }
    if (v === 0) rig.stand(at.x, y, at.z, at.yaw).play(dt, at.length < 1.2 ? 'talk' : whim < 0.6 ? 'phone' : 'idle');
    else if (v > 2.4) {
      const glide = sin(rig.phase * 2 * PI);
      rig.stand(at.x, y, at.z, at.yaw + glide * 0.16, glide * 0.08).walk(dt, v * dt, 'skate');
    } else {
      rig.stand(at.x, y, at.z, at.yaw).walk(dt, v * dt, gait(v));
      rig.gesture(dt, whim < 0.09 && !rig.about.with ? 'phone' : undefined);
    }
  }

  const api = {
    crowd: {
      add(rig) {
        rig.shown = 1;
        api.show(rig, 1);
      },
    },
    person: (seed) => kit.actor(seed, { who: 'adult' }),
    near: () => drawn.map(([, s, at]) => ({ id: s.id, x: at.x, z: at.z, yaw: at.yaw, bike: s.bike })),
    body: people.body,
    limp: people.limp,
    ride(rig, x, y, z, yaw, lean, turn, colour, n, pitch = 0) {
      const [back, up] = [REAR * (1 - cos(pitch)), REAR * sin(pitch)];
      rig.stand(x - sin(yaw) * back, y + up, z - cos(yaw) * back, yaw, lean).pose('ride', turn / (2 * PI));
      root.position.set(rig.x, rig.y, rig.z);
      root.rotation.set(-pitch, yaw, lean, 'YXZ');
      root.scale.setScalar(rig.scale * (rig.about.tall < 1.6 ? 0.8 : 1));
      root.updateMatrixWorld(true);
      bikes.put(root.matrixWorld, colour, root.position.distanceTo(cam.position));
      return n;
    },
    box() {
      if (boxes.count < GUESTS) boxes.setMatrixAt(boxes.count++, root.matrixWorld);
    },
    wave(rig, left) {
      rig.gesture(wait, 'wave', 0.2 + 0.3 * (2 - left));
      rig.waved = true;
    },
    dress(rig, colour) {
      rig.look = { ...rig.look, top: ink(`#${colour.getHexString()}`), coat: ink(`#${colour.getHexString()}`) };
    },
    show(rig, amount) {
      if (!rig.waved) rig.gesture(wait);
      rig.waved = false;
      rig.shown = amount;
      people.add(rig);
    },
    set(W, K, c) {
      segs = [];
      for (const [list, bike] of [
        [W, false],
        [K, true],
      ])
        for (let i = 0; i < list.length; i += 8) {
          const [ax, az, bx, bz] = list.slice(i, i + 4);
          if (min(ax, bx) > c.x + 250 || Math.max(ax, bx) < c.x - 250) continue;
          if (min(az, bz) > c.z + 250 || Math.max(az, bz) < c.z - 250) continue;
          segs.push({ a: list.slice(i, i + 8), bike, seed: seedOf(list, i), id: `${list[i]},${list[i + 5]},${bike}` });
        }
    },
    update(dt, t, c, R, extra) {
      wait = dt;
      cam.updateMatrixWorld();
      view.setFromProjectionMatrix(
        seen.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
        cam.coordinateSystem,
        cam.reversedDepth,
      );
      const near = [];
      const here = new Set();
      if (R > 0)
        for (const s of segs) {
          const at = along(s.a, t, s.bike, {});
          const d = hypot(at.x - c.x, at.z - c.z);
          if (d >= R) continue;
          here.add(s.id);
          ball.center.set(at.x, s.a[7] + 0.9, at.z);
          if (view.intersectsSphere(ball) || ball.center.distanceTo(cam.position) < 12) near.push([d, s, at]);
        }
      near.sort((a, b) => a[0] - b[0]);
      let r = R;
      if (near.length > most) {
        r = near[most][0];
        near.length = most;
      }
      drawn = near;
      uNearFolk.value.set(c.x, c.z, r);
      people.begin(cam);
      bikes.begin();
      boxes.count = 0;
      for (const [, s, at] of near) {
        if (!rigs.has(s.id)) rigs.set(s.id, born(s, at));
        const known = rigs.get(s.id);
        live(dt, t, s, at, known);
        people.add(known.rig);
      }
      for (const id of rigs.keys()) if (!here.has(id)) rigs.delete(id);
      extra?.(0);
      boxes.instanceMatrix.needsUpdate = true;
      boxes.visible = boxes.count > 0;
      bikes.end();
      people.end();
    },
  };
  return api;
}
