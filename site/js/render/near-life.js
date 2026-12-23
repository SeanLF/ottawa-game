// Close-up life: modelled trees and jointed people (from slop-newyork) stand in for the simple ones near the viewer

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attributeArray, instanceIndex, screenCoordinate, varying } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { PERSON_BONES as BONES, PersonCrowd, PersonRig } from '../vendor/slop/pedestrians.js';
import { prand } from '../vendor/slop/random.js';
import { buildTreeGeometries, createLeafAtlas } from '../vendor/slop/trees.js';
import { createTreeMaterial } from '../vendor/slop/tsl-materials.js';
import { hash } from './tsl.js';
import { uNearFolk, uNearTrees } from './uniforms.js';

const SUMMER = [
    [0.075, 0.15, 0.026],
    [0.105, 0.195, 0.03],
    [0.055, 0.12, 0.022],
  ],
  LOCUST = [
    [0.2, 0.27, 0.04],
    [0.25, 0.31, 0.05],
    [0.15, 0.22, 0.03],
  ];
const FALL = [
    [0.55, 0.09, 0.02],
    [0.66, 0.24, 0.02],
    [0.62, 0.42, 0.04],
    [0.42, 0.05, 0.02],
    [0.6, 0.32, 0.03],
  ],
  BLOOM = [
    [0.85, 0.45, 0.56],
    [0.95, 0.72, 0.78],
    [0.8, 0.36, 0.5],
  ];
export function makeNearTrees(trees) {
  const atlas = createLeafAtlas(),
    mat = createTreeMaterial(atlas.texture),
    CAP = [70, 420, 1500],
    group = new THREE.Group(),
    T = [],
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    UP = new THREE.Vector3(0, 1, 0),
    P = new THREE.Vector3(),
    S = new THREE.Vector3();
  for (let s = 0; s < 3; s++)
    for (let v = 0; v < 2; v++)
      buildTreeGeometries(s, v, atlas.tileMeters).forEach((g, l) => {
        const d = new THREE.InstancedBufferAttribute(new Float32Array(CAP[l] * 4), 4);
        g.setAttribute('aTreeData', d);
        const m = new THREE.InstancedMesh(g, mat, CAP[l]);
        m.count = 0;
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        group.add(m);
        T[(s * 2 + v) * 3 + l] = { m, d };
      });
  const at = new THREE.Vector3(1e9, 0, 0);
  let was = '';
  group.userData.update = (c, R, season) => {
    if (R <= 0) {
      if (uNearTrees.value.z) {
        uNearTrees.value.set(0, 0, 0);
        for (const t of T) t.m.count = 0;
        at.x = 1e9;
      }
      return;
    }
    if (Math.hypot(c.x - at.x, c.z - at.z) < 9 && was === season + R) return;
    at.copy(c);
    was = season + R;
    const L = [],
      R2 = R * R;
    for (const q of trees.userData.cells.values()) {
      if (Math.abs(q.cx - c.x) > 250 + R || Math.abs(q.cz - c.z) > 250 + R) continue;
      const a = q.pair[0].geometry.attributes.aT.array;
      for (let i = 0; i < a.length; i += 4) {
        const d = (a[i] - c.x) ** 2 + (a[i + 1] - c.z) ** 2,
          ty = Math.floor(a[i + 3]),
          r = a[i + 3] - ty;
        if (d < R2 && !(ty > 1 && r < 0.421)) L.push([d, a[i], a[i + 1], a[i + 2], r, ty]);
      }
    }
    L.sort((a, b) => a[0] - b[0]);
    let rad = R;
    if (L.length > 3800) rad = Math.sqrt(L[3800][0]) - 0.01;
    const n = new Uint16Array(18);
    for (const [d, x, z, s, r, ty] of L) {
      if (d >= rad * rad) break;
      const sp = ty === 1 ? (r < 0.6 ? 1 : 0) : ty > 1 ? (r < 0.7 ? 0 : 2) : r < 0.4 ? 0 : r < 0.7 ? 1 : 2,
        l = d < 38 ** 2 ? 0 : d < 120 ** 2 ? 1 : 2;
      let k = (sp * 2 + ((r * 97) % 1 < 0.5 ? 0 : 1)) * 3 + l;
      if (n[k] >= CAP[l]) {
        k = [0, 3, 6, 9, 12, 15].map((b) => b + l).sort((a, b) => n[a] - n[b])[0];
        if (n[k] >= CAP[l]) {
          rad = Math.sqrt(d) - 0.01;
          break;
        }
      }
      const e = T[k],
        i = n[k]++,
        h = s * 1.02,
        v = 0.78 + ((r * 41) % 1) * 0.44,
        J =
          season === 'autumn' && (r * 57) % 1 > 0.12
            ? FALL[((r * 733) % 5) | 0]
            : season === 'spring' && ty < 2 && (r * 119) % 10 > 5.8
              ? BLOOM[((r * 311) % 3) | 0]
              : sp === 1
                ? LOCUST[((r * 311) % 3) | 0]
                : SUMMER[((r * 311) % 3) | 0];
      Q.setFromAxisAngle(UP, r * 6.28);
      M.compose(P.set(x, 0.2, z), Q, S.set(h, h * (0.92 + ((r * 23) % 1) * 0.2), h));
      e.m.setMatrixAt(i, M);
      e.d.setXYZW(i, J[0] * v, J[1] * v, J[2] * v, sp + ((r * 61) % 1) * 0.99);
    }
    T.forEach((e, k) => {
      e.m.count = n[k];
      e.m.visible = n[k] > 0;
      e.m.instanceMatrix.needsUpdate = true;
      e.d.needsUpdate = true;
    });
    uNearTrees.value.set(c.x, c.z, rad);
  };
  return group;
}

const BIKE = {
  seat: new THREE.Vector3(0, 0.98, -0.28),
  bars: new THREE.Vector3(0, 0.98, 0.4),
  gripHalf: 0.22,
  bracket: new THREE.Vector3(0, 0.34, -0.145),
  crankLength: 0.17,
};
export function bikeGeometry() {
  // upright city bike with a front crate and mudguards
  const L = [],
    add = (g, h, x = 0, y = 0, z = 0, rx = 0, rz = 0) => {
      g = g.index ? g.toNonIndexed() : g;
      g.deleteAttribute('uv');
      if (rx) g.rotateX(rx);
      if (rz) g.rotateZ(rz);
      g.translate(x, y, z);
      const c = new THREE.Color(h),
        n = g.attributes.position.count,
        a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      L.push(g);
    },
    tube = (r, l) => new THREE.CylinderGeometry(r, r, l, 7),
    fr = '#ffffff',
    bk = '#17181b',
    st = '#b9bec4';
  for (const z of [0.58, -0.58]) {
    add(new THREE.TorusGeometry(0.33, 0.024, 7, 22).rotateY(Math.PI / 2), bk, 0, 0.355, z);
    add(new THREE.TorusGeometry(0.302, 0.009, 5, 22).rotateY(Math.PI / 2), st, 0, 0.355, z);
    for (let k = 0; k < 5; k++) add(tube(0.0035, 0.6), st, 0, 0.355, z, (k * Math.PI) / 5);
    add(
      new THREE.TorusGeometry(0.37, 0.016, 4, 12, 2.2).rotateY(Math.PI / 2).rotateX(z > 0 ? -0.9 : 0.3),
      fr,
      0,
      0.355,
      z,
    );
  }
  add(tube(0.022, 0.72), fr, 0, 0.78, 0.04, Math.PI * 0.46);
  add(tube(0.026, 0.78), fr, 0, 0.58, 0.16, Math.PI * 0.28);
  add(tube(0.022, 0.64), fr, 0, 0.66, -0.22, -0.22);
  add(tube(0.014, 0.46), fr, 0, 0.35, -0.36, Math.PI / 2);
  add(tube(0.018, 0.68), st, 0, 0.68, 0.48, -0.24);
  add(tube(0.016, 0.5), st, 0, 0.98, 0.4, 0, Math.PI / 2);
  add(new THREE.BoxGeometry(0.15, 0.06, 0.27), '#5a3a22', 0, 0.96, -0.28);
  add(new THREE.BoxGeometry(0.36, 0.2, 0.28), '#8a6238', 0, 0.88, 0.68);
  add(new THREE.BoxGeometry(0.03, 0.34, 0.03), st, 0.07, 0.34, -0.145);
  add(new THREE.SphereGeometry(0.03, 6, 5), '#ff2a20', 0, 0.82, -0.38);
  return mergeGeometries(L);
}
export function boxGeometry() {
  const part = (hex, w, h, d, x, y, z) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    g.deleteAttribute('uv');
    const c = new THREE.Color(hex);
    const n = g.attributes.position.count;
    g.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(
        Array.from({ length: n }).flatMap(() => [c.r, c.g, c.b]),
        3,
      ),
    );
    return g;
  };
  const wheel = new THREE.CylinderGeometry(0.2, 0.2, 0.05, 14).rotateZ(Math.PI / 2);
  wheel.deleteAttribute('uv');
  const black = new Float32Array(wheel.attributes.position.count * 3).fill(0.012);
  wheel.setAttribute('color', new THREE.BufferAttribute(black, 3));
  return mergeGeometries([
    part('#b98a52', 0.66, 0.04, 0.95, 0, 0.36, 1.3),
    ...[-0.33, 0.33].map((x) => part('#a87843', 0.035, 0.46, 0.95, x, 0.58, 1.3)),
    ...[0.83, 1.77].map((z) => part('#c79a62', 0.66, 0.46, 0.035, 0, 0.58, z)),
    part('#1c4f46', 0.52, 0.26, 0.6, 0.02, 0.62, 1.32),
    ...[-0.3, 0.3].map((x) => wheel.clone().translate(x, 0.2, 1.55)),
    part('#2a2c30', 0.05, 0.05, 0.7, 0, 0.32, 0.75),
  ]);
}
const LOOK = 30;
const TOP_COLOUR = LOOK * 4 + 2;
const SHOULDER = new THREE.Vector3();
const HAND = new THREE.Vector3();
const TURN = new THREE.Quaternion();
const ELBOW = new THREE.Vector3();
const AHEAD = new THREE.Vector3();
function raiseArm(rig, t) {
  const at = BONES.CHEST * 8;
  const upper = rig.bind[BONES.UPPER_ARM_R];
  const fore = rig.bind[BONES.FOREARM_R];
  const out = Math.sign(upper.x);
  TURN.fromArray(rig.pose, at);
  SHOULDER.copy(upper).multiplyScalar(rig.s).applyQuaternion(TURN);
  SHOULDER.add(HAND.fromArray(rig.pose, at + 4));
  HAND.set(out * (0.16 + Math.sin(t * 9) * 0.16), 0.48, 0.12)
    .multiplyScalar(rig.s)
    .applyQuaternion(TURN)
    .add(SHOULDER);
  ELBOW.set(out, 0.1, 0).applyQuaternion(TURN);
  AHEAD.set(0, 0, 1).applyQuaternion(TURN);
  const tilt = Math.atan2(fore.x - upper.x, upper.y - fore.y);
  const length = upper.distanceTo(fore);
  rig.limb(
    BONES.UPPER_ARM_R,
    BONES.FOREARM_R,
    SHOULDER,
    HAND,
    length * rig.s,
    (length * 0.85 + 0.07) * rig.s,
    ELBOW,
    AHEAD,
    tilt,
  );
}
const REAR = 0.58;
const PAINT = ['#1f6b5e', '#b8322c', '#23577d', '#e0a02f', '#2c2f38', '#d8d2c4'].map((c) => new THREE.Color(c)),
  _flat = (o) => o || 0;
const GUESTS = 42;
export function makeNearFolk(scene, max = 130) {
  const all = max + GUESTS,
    fades = attributeArray(new Float32Array(all).fill(1), 'float').toReadOnly(),
    shown = hash(screenCoordinate.xy).lessThan(varying(fades.element(instanceIndex))),
    crowd = new PersonCrowd(all, { farDistance: 20 }),
    bikes = new THREE.InstancedMesh(
      bikeGeometry(),
      new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 }),
      all,
    ),
    boxes = new THREE.InstancedMesh(
      boxGeometry(),
      new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7 }),
      GUESTS,
    );
  crowd.lods[0].mesh.material.maskNode = shown;
  boxes.count = 0;
  boxes.castShadow = true;
  boxes.frustumCulled = false;
  scene.add(boxes);
  let faded = false;
  bikes.count = 0;
  bikes.castShadow = true;
  bikes.frustumCulled = false;
  for (const m of crowd.meshes) scene.add(m);
  scene.add(bikes);
  for (let i = 0; i < all; i++) bikes.setColorAt(i, PAINT[0]);
  let segs = [],
    rigs = new Map();
  const root = new THREE.Object3D(),
    _ground = (y) => y ?? 0.2,
    person = (s) => {
      const f = prand(s, 1.7) < 0.5,
        kid = prand(s, 8.2) < 0.14;
      return new PersonRig({
        seed: (Math.floor(s * 7919) % 5000) + 1,
        scale: (kid ? 0.72 : f ? 0.94 : 1.02) * (0.95 + prand(s, 3.1) * 0.1),
        female: f,
        girth: 0.92 + prand(s, 4.4) * 0.2,
        hair: f ? 0.5 + prand(s, 5.5) * 0.5 : prand(s, 5.5) * 0.3,
      });
    };
  const api = {
    crowd,
    person,
    ride(rig, x, y, z, yaw, lean, phase, colour, i, pitch = 0) {
      const back = REAR * (1 - Math.cos(pitch));
      root.position.set(x - Math.sin(yaw) * back, y + REAR * Math.sin(pitch), z - Math.cos(yaw) * back);
      root.rotation.set(-pitch, yaw, lean, 'YXZ');
      root.updateMatrix();
      root.updateMatrixWorld(true);
      rig.ride(root, phase, BIKE);
      bikes.setMatrixAt(i, root.matrixWorld);
      bikes.setColorAt(i, colour);
    },
    box() {
      boxes.setMatrixAt(boxes.count++, root.matrixWorld);
    },
    wave: raiseArm,
    dress(rig, colour) {
      const byte = (v) => Math.round(Math.sqrt(v) * 255);
      rig.pose[TOP_COLOUR] = byte(colour.r) + byte(colour.g) * 256 + byte(colour.b) * 65536;
    },
    show(rig, amount) {
      const slot = crowd.lods[0].count;
      crowd.add(rig, 0);
      if (amount >= 1 || slot >= all) return;
      fades.value.array[slot] = amount;
      faded = true;
    },
    set(W, K, c) {
      segs = [];
      [W, K].forEach((A, k) => {
        for (let i = 0; i < A.length; i += 8) {
          const x0 = Math.min(A[i], A[i + 2]),
            x1 = Math.max(A[i], A[i + 2]),
            z0 = Math.min(A[i + 1], A[i + 3]),
            z1 = Math.max(A[i + 1], A[i + 3]);
          if (c.x > x0 - 190 && c.x < x1 + 190 && c.z > z0 - 190 && c.z < z1 + 190)
            segs.push({ a: A.slice(i, i + 8), k, id: A[i] * 1.37 + A[i + 1] * 7.1 + A[i + 5] * 991 + k });
        }
      });
    },
    update(dt, t, c, R, extra) {
      const near = [];
      if (R > 0)
        for (const s of segs) {
          const [ax, az, bx, bz, v, ph] = s.a,
            dx = bx - ax,
            dz = bz - az,
            L = Math.max(0.01, Math.hypot(dx, dz));
          let u = (((t * v) / (L * 2) + ph) % 1) * 2,
            b = 1;
          if (u >= 1) {
            u = 2 - u;
            b = -1;
          }
          const x = ax + dx * u,
            z = az + dz * u,
            d = Math.hypot(x - c.x, z - c.z);
          if (d < R) near.push([d, x, z, Math.atan2(dx * b, dz * b), s]);
        }
      near.sort((a, b) => a[0] - b[0]);
      let r = R;
      if (near.length > max) {
        r = near[max][0];
        near.length = max;
      }
      uNearFolk.value.set(c.x, c.z, r);
      crowd.begin();
      let n = 0;
      const live = new Set();
      for (const [d, x, z, h, s] of near) {
        let g = rigs.get(s.id);
        if (!g) {
          g = person(s.a[5] + s.a[6]);
          rigs.set(s.id, g);
        }
        live.add(s.id);
        const y = s.a[7];
        if (s.k) {
          api.ride(g, x, y, z, h, 0, (t * s.a[4]) / 0.75 + s.a[5] * 9, PAINT[(s.a[6] * 6) | 0], n++);
        } else g.update(dt, x, z, h, () => Math.max(y, -3.15));
        crowd.add(g, d);
      }
      for (const k of rigs.keys()) if (!live.has(k)) rigs.delete(k);
      boxes.count = 0;
      const wasFaded = faded;
      if (faded) fades.value.array.fill(1);
      faded = false;
      if (extra) n = extra(n);
      if (faded || wasFaded) fades.value.needsUpdate = true;
      boxes.instanceMatrix.needsUpdate = true;
      crowd.end();
      bikes.count = n;
      bikes.instanceMatrix.needsUpdate = true;
      bikes.instanceColor.needsUpdate = true;
    },
  };
  return api;
}
