import * as THREE from 'three/webgpu';
import { buildTreeGeometries, createLeafAtlas } from '../vendor/slop/trees.js';
import { createTreeMaterial } from '../vendor/slop/tsl-materials.js';
import { clearOfLens } from './tsl.js';
import { uNearTrees } from './uniforms.js';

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
    mat = clearOfLens(createTreeMaterial(atlas.texture), 1.1, 3),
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
      const { aT, aY } = q.pair[0].geometry.attributes;
      const a = aT.array;
      for (let i = 0; i < a.length; i += 4) {
        const d = (a[i] - c.x) ** 2 + (a[i + 1] - c.z) ** 2,
          ty = Math.floor(a[i + 3]),
          r = a[i + 3] - ty;
        if (d < R2 && !(ty > 1 && r < 0.421)) L.push([d, a[i], a[i + 1], a[i + 2], r, ty, aY ? aY.array[i / 4] : 0.2]);
      }
    }
    L.sort((a, b) => a[0] - b[0]);
    let rad = R;
    if (L.length > 3800) rad = Math.sqrt(L[3800][0]) - 0.01;
    const n = new Uint16Array(18);
    for (const [d, x, z, s, r, ty, y] of L) {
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
      M.compose(P.set(x, y, z), Q, S.set(h, h * (0.92 + ((r * 23) % 1) * 0.2), h));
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
