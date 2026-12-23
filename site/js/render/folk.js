import * as THREE from 'three/webgpu';
import { gait } from '../core/actor.js';
import { makeHabits } from '../core/habits.js';
import { makeLane } from '../core/lanes.js';
import { ink, painted, seedOf } from '../core/wardrobe.js';
import { bikeGeometry, boxGeometry, farBikeGeometry } from './bikes.js';
import { makeCarried } from './carried.js';
import { makePeople, SHADOW_LAYER } from './people.js';
import { uNearFolk } from './uniforms.js';

const PAINT = ['#1f6b5e', '#b8322c', '#23577d', '#e0a02f', '#2c2f38', '#d8d2c4'].map((c) => new THREE.Color(c));
const GUESTS = 42;
const BIKES = 200;
const CLOSE = 45;
const METRES_A_RADIAN = 0.75;
const REAR = 0.58;
const SKATES = 2.4;
const POINTS = 0.24;
const ALONE = { me: null, ground: () => null, threats: [], door: () => null };
const FADES = [0.5, 1.1];
const { hypot, max, min, sin, cos, PI } = Math;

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

export function makeFolk({ scene, cam, kit, phone, placed }) {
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
  const habits = makeHabits();
  const alone = { ...ALONE, blocked: (x, z, r) => placed.occupied(x, z, r) };
  const rigs = new WeakMap();
  const drawn = new Map();
  const carried = makeCarried(scene);
  let wait = 0;
  let guest = null;

  function born(p) {
    const beside = [];
    for (const { x, z, look } of drawn.values()) if (hypot(x - p.x, z - p.z) < 6) beside.push(look);
    const who = p.bike || p.lane.v > SKATES ? 'rider' : p.scene || p.does === 'chat' ? 'adult' : 'anyone';
    const rig = kit.actor(p.seed, { beside, who, ice: !p.bike && p.lane.v > SKATES });
    const { kind, with: carries } = rig.about;
    p.able = !carries && (kind === 'man' || kind === 'woman');
    rig.crank = p.seed;
    rig.stand(p.x, p.y, p.z, p.yaw);
    return rig;
  }
  function pose(dt, p, rig) {
    const pace = Math.abs(p.moved) / Math.max(dt, 0.001);
    rig.speed += (pace - rig.speed) * min(1, dt * 7);
    if (p.lane.v > SKATES && p.does === 'walk') {
      const glide = sin(rig.phase * 2 * PI);
      rig.stand(p.x, p.y, p.z, p.yaw + glide * 0.16, glide * 0.08).walk(dt, p.moved, 'skate');
      return;
    }
    rig.stand(p.x, p.y, p.z, p.yaw);
    if (p.does === 'stay' && p.slot.seat) rig.play(dt, 'sit');
    else if (rig.speed > 0.2) rig.walk(dt, p.moved, gait(rig.speed));
    else rig.play(dt, p.pose === 'sit' ? 'idle' : p.pose);
    if (p.hand === 'point') rig.gesture(dt, 'wave', POINTS);
    else rig.gesture(dt, p.hand === 'phone' && p.able ? 'phone' : undefined);
  }
  function closeUp({ x, y, z }) {
    if (cam.position.y - y > 2.3) return 1;
    return max(0, min(1, (hypot(x - cam.position.x, z - cam.position.z) - FADES[0]) / (FADES[1] - FADES[0])));
  }
  function draw(dt, p, rig) {
    rig.gaze = p.gaze;
    rig.shown = p.shown * closeUp(p);
    if (p.bike) {
      rig.crank += p.moved / METRES_A_RADIAN;
      api.ride(rig, p.x, p.y, p.z, p.yaw, p.lean, rig.crank, PAINT[(p.tint * 6) | 0]);
    } else pose(dt, p, rig);
    if (p.slot?.role === 'player' && p.does === 'stay') carried.guitar(p, rig.scale);
    people.add(rig);
  }

  const api = {
    crowd: {
      add(rig) {
        rig.shown = 1;
        api.show(rig, 1);
      },
    },
    person: (seed, who = 'adult') => kit.actor(seed, { who }),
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
      rig.look = painted(rig.look, ink(`#${colour.getHexString()}`));
    },
    show(rig, amount) {
      if (!rig.waved) rig.gesture(wait);
      rig.waved = false;
      rig.shown = amount;
      people.add(rig);
    },
    set(W, K, c) {
      const lanes = [];
      for (const [list, bike] of [
        [W, false],
        [K, true],
      ])
        for (let i = 0; i < list.length; i += 8) {
          const [ax, az, bx, bz] = list.slice(i, i + 4);
          if (min(ax, bx) > c.x + 250 || max(ax, bx) < c.x - 250) continue;
          if (min(az, bz) > c.z + 250 || max(az, bz) < c.z - 250) continue;
          const a = list.slice(i, i + 8);
          lanes.push(makeLane(a, bike, `${ax},${list[i + 5]},${bike}`, seedOf(list, i)));
        }
      habits.setLanes(lanes);
    },
    addSpots: habits.addSpots,
    people: habits.people,
    react: habits.react,
    ring: habits.ring,
    fright: habits.fright,
    heard: habits.heard,
    tramAt: habits.tramAt,
    alight: habits.alight,
    near: () => [...drawn.keys()].map(({ id, x, z, yaw, bike }) => ({ id, x, z, yaw, bike })),
    meet(next) {
      guest = next;
    },
    update(dt, t, c, R, { hour, winter }, extra) {
      wait = dt;
      cam.updateMatrixWorld();
      view.setFromProjectionMatrix(
        seen.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
        cam.coordinateSystem,
        cam.reversedDepth,
      );
      habits.step(dt, { ...alone, ...guest, t, at: { x: c.x, z: c.z }, reach: R, most, hour, winter });
      uNearFolk.value.set(c.x, c.z, habits.reach);
      people.begin(cam);
      bikes.begin();
      carried.begin();
      boxes.count = 0;
      drawn.clear();
      for (const p of habits.people.values()) {
        ball.center.set(p.x, p.y + 0.9, p.z);
        if (!view.intersectsSphere(ball) && ball.center.distanceTo(cam.position) > 12) continue;
        if (!rigs.has(p)) rigs.set(p, born(p));
        const rig = rigs.get(p);
        drawn.set(p, rig);
        draw(dt, p, rig);
      }
      extra?.(0);
      boxes.instanceMatrix.needsUpdate = true;
      boxes.visible = boxes.count > 0;
      bikes.end();
      carried.end();
      people.end();
    },
  };
  return api;
}
