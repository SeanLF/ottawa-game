import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three/webgpu';
import { bikeGeometry, boxGeometry } from './near-life.js';

const DOCKS = 24;
const BIKES = DOCKS * 9;
const PAINT = new THREE.Color('#d8322a');
const ELECTRIC = new THREE.Color('#2f6fd0');
const CARGO = new THREE.Color('#1f6b5e');
const STOPS = 40;
const MIDDLE = 0.49;
const paintOf = (bike) => (bike.cargo ? CARGO : bike.electric ? ELECTRIC : PAINT);

function part(hex, geometry, x, y, z) {
  const g = geometry.translate(x, y, z);
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const colours = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colours.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return g;
}
const box = (hex, w, h, d, x, y, z) => part(hex, new THREE.BoxGeometry(w, h, d), x, y, z);

const stand = () =>
  mergeGeometries([
    box('#7d8286', 6.4, 0.05, 0.5, 0.35, 0.03, -0.72),
    ...Array.from({ length: 9 }, (_, k) => {
      const x = (k - 3.5) * 0.64 + (k === 8 ? 0.4 : 0);
      return box('#3b4045', 0.09, 0.62, 0.16, x, 0.33, -0.76);
    }),
    box('#2a2e33', 0.08, 2.3, 0.08, -2.85, 1.15, -0.76),
    box('#f4efe6', 0.5, 0.62, 0.07, -2.85, 2.05, -0.76),
    box('#c4161c', 0.5, 0.16, 0.075, -2.85, 2.28, -0.76),
    box('#1d2a33', 0.34, 0.5, 0.2, -2.85, 1.05, -0.7),
  ]);

const tramStop = () =>
  mergeGeometries([
    box('#2a2e33', 0.09, 3, 0.09, 0, 1.5, 0),
    box('#c4161c', 0.09, 0.62, 0.9, 0, 2.75, 0),
    box('#f4efe6', 0.1, 0.12, 0.7, 0, 2.75, 0),
    box('#1d2a33', 0.08, 0.9, 0.55, 0, 1.45, 0),
    box('#8a6238', 0.42, 0.07, 1.9, 0, 0.47, -1.7),
    ...[-2.4, -1].map((z) => box('#2a2e33', 0.36, 0.45, 0.07, 0, 0.22, z)),
  ]);

export function makeDockStands(scene) {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1 });
  const many = (geometry, most) => {
    const mesh = new THREE.InstancedMesh(geometry, material, most);
    mesh.count = 0;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const stands = many(stand(), DOCKS);
  const bikes = many(bikeGeometry(), BIKES);
  const boxes = many(boxGeometry(), DOCKS + 1);
  const poles = many(tramStop(), STOPS);
  const all = [stands, bikes, boxes, poles];
  for (let i = 0; i < BIKES; i++) bikes.setColorAt(i, PAINT);
  const at = new THREE.Object3D();
  const put = (mesh, x, y, z, yaw, colour, turn) => {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    at.position.set(x, y, z);
    if (turn) at.quaternion.copy(turn);
    else at.rotation.set(0, yaw, 0);
    if (turn) at.translateY(-MIDDLE);
    at.updateMatrix();
    if (colour) mesh.setColorAt(mesh.count, colour);
    mesh.setMatrixAt(mesh.count++, at.matrix);
  };

  return (docks, stops, loose, ground) => {
    for (const mesh of all) mesh.count = 0;
    for (const dock of docks) {
      const y = ground(dock.x, dock.z);
      put(stands, dock.x, y, dock.z, dock.yaw);
      for (const b of dock.bikes) {
        const yaw = b.cargo ? dock.yaw : dock.yaw + Math.PI;
        put(bikes, b.x, y, b.z, yaw, paintOf(b));
        if (b.cargo) put(boxes, b.x, y, b.z, yaw);
      }
    }
    if (loose) {
      const { x, y, z, yaw, turn } = loose;
      put(bikes, x, y, z, yaw, paintOf(loose), turn);
      if (loose.cargo) put(boxes, x, y, z, yaw, null, turn);
    }
    for (const s of stops) put(poles, s.x, ground(s.x, s.z), s.z, s.yaw);
    for (const mesh of all) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    bikes.instanceColor.needsUpdate = true;
  };
}
