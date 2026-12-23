import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { bikeGeometry } from '../../../render/bikes.js';

function part(hex, geometry, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
  const g = (geometry.index ? geometry.toNonIndexed() : geometry).rotateX(rx).rotateY(ry).rotateZ(rz);
  g.translate(x, y, z);
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const colours = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colours.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return g;
}
const box = (hex, w, h, d, at, turn) => part(hex, new THREE.BoxGeometry(w, h, d), at, turn);
const rod = (hex, r, h, at, turn, r2 = r) => part(hex, new THREE.CylinderGeometry(r2, r, h, 12), at, turn);

const shapes = {
  barrel: () => [
    rod('#8a5a2c', 0.15, 0.4, [0, 0.2, 0]),
    ...[0.07, 0.33].map((y) => rod('#3b4045', 0.157, 0.03, [0, y, 0])),
    rod('#c9823a', 0.12, 0.02, [0, 0.41, 0]),
  ],
  chair: () => [
    box('#1f6b5e', 0.44, 0.04, 0.42, [0, 0.45, 0]),
    box('#1f6b5e', 0.44, 0.3, 0.04, [0, 0.74, -0.21], [-0.14, 0, 0]),
    ...[-0.19, 0.19].flatMap((x) => [
      box('#b9bec4', 0.03, 0.46, 0.03, [x, 0.22, 0.17]),
      box('#b9bec4', 0.03, 0.86, 0.03, [x, 0.42, -0.2]),
    ]),
  ],
  heap: () => [
    part('#eef3f8', new THREE.IcosahedronGeometry(0.62, 1).scale(1, 0.55, 0.9), [0, 0.12, 0]),
    part('#e3ebf2', new THREE.IcosahedronGeometry(0.4, 1).scale(1, 0.6, 1), [0.4, 0.08, 0.2]),
  ],
  shovel: () => [
    rod('#8a6238', 0.018, 1.25, [0, 0.8, 0]),
    box('#c4161c', 0.42, 0.34, 0.03, [0, 0.14, 0.03], [0.25, 0, 0]),
  ],
  bike: () => [bikeGeometry()],
  parcel: () => [
    box('#b98a52', 0.4, 0.24, 0.3, [0, 0.12, 0]),
    box('#f4efe6', 0.41, 0.245, 0.05, [0, 0.12, 0]),
    box('#f4efe6', 0.05, 0.245, 0.31, [0, 0.12, 0]),
  ],
};
const MOST = { barrel: 12, chair: 14, heap: 8, shovel: 1, parcel: 3, bike: 8 };
const PLAIN = new THREE.Color('#ffffff');

export function makeKit(scene) {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 });
  const meshes = new Map();
  const at = new THREE.Object3D();
  const tint = new THREE.Color();
  const root = new THREE.Object3D();
  root.add(at);

  function meshOf(kind) {
    if (!meshes.has(kind)) {
      const mesh = new THREE.InstancedMesh(mergeGeometries(shapes[kind]()), material, MOST[kind]);
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      for (let i = 0; i < MOST[kind]; i++) mesh.setColorAt(i, PLAIN);
      mesh.count = 0;
      scene.add(mesh);
      meshes.set(kind, mesh);
    }
    return meshes.get(kind);
  }
  return {
    begin() {
      for (const mesh of meshes.values()) mesh.count = 0;
    },
    on({ x, y, z, yaw = 0, lean = 0 }) {
      root.position.set(x, y, z);
      root.rotation.set(0, yaw, lean, 'YXZ');
    },
    put(kind, x, y, z, { yaw = 0, tip = 0, roll = 0, size = 1, colour = null } = {}) {
      const mesh = meshOf(kind);
      if (mesh.count >= MOST[kind]) return;
      at.position.set(x, y, z);
      at.rotation.set(tip, yaw, roll, 'YXZ');
      at.scale.setScalar(size);
      root.updateMatrixWorld(true);
      if (colour) mesh.setColorAt(mesh.count, tint.set(colour));
      mesh.setMatrixAt(mesh.count++, at.matrixWorld);
    },
    end() {
      for (const mesh of meshes.values()) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      }
    },
    hide() {
      for (const mesh of meshes.values()) mesh.visible = false;
    },
  };
}
