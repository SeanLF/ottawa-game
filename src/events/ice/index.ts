import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { uni } from "../../core/core";
import { front, ice, shine } from "./look";
import { plinthOf, SNOW } from "./plinths";

export interface Carved {
  name: string;
  x: number;
  y: number /** Where its foot is. */;
  z: number;
  turn: number;
}
const FILE = "/models/ice/carved-1.glb",
  BLOCK = "/models/kit/placed-snow_block-near.glb",
  MOST = 24,
  CLOSE = 20,
  SEEN = 420;
const plain = (o: THREE.Object3D): THREE.BufferGeometry => {
  const { geometry: from, matrixWorld } = o as THREE.Mesh,
    n = from.attributes.position.count,
    g = new THREE.BufferGeometry(),
    v = new THREE.Vector3(),
    turn = new THREE.Matrix3().getNormalMatrix(matrixWorld),
    at = new Float32Array(n * 3),
    up = new Float32Array(n * 3),
    deep = new Float32Array(n);
  for (let k = 0; k < n; k += 1) {
    v.fromBufferAttribute(from.attributes.position, k)
      .applyMatrix4(matrixWorld)
      .toArray(at, k * 3);
    v.fromBufferAttribute(from.attributes.normal, k)
      .applyMatrix3(turn)
      .normalize()
      .toArray(up, k * 3);
    deep[k] = from.attributes._deep?.getX(k) ?? 1;
  }
  return g
    .setAttribute("position", new THREE.BufferAttribute(at, 3))
    .setAttribute("normal", new THREE.BufferAttribute(up, 3))
    .setAttribute("_deep", new THREE.BufferAttribute(deep, 1))
    .setIndex(from.index);
};
/** All ice carvings in two draws, the nearest ones in their fine shape, and the light they throw on their snow. */
export const carvings = async (scene: THREE.Object3D) => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    [{ scene: made }, { scene: snow }] = await Promise.all([FILE, BLOCK].map((f) => loader.loadAsync(f))),
    shapes = new Map<string, THREE.BufferGeometry>();
  for (const o of [made, snow]) o.updateMatrixWorld(true);
  made.traverse((o) => {
    if (o instanceof THREE.Mesh) shapes.set(o.name, plain(o));
  });
  const sum = (count: (g: THREE.BufferGeometry) => number) => [...shapes.values()].reduce((n, g) => n + count(g), 0),
    sizes = [MOST, sum((g) => g.attributes.position.count), sum((g) => g.index?.count ?? 0)] as const,
    bed = (material: THREE.Material, order: number) =>
      Object.assign(new THREE.BatchedMesh(...sizes, material), {
        renderOrder: order,
        visible: false,
        sortObjects: false,
        frustumCulled: false,
      });
  const first = Object.assign(bed(front(), 14), { name: "ice front", castShadow: true }),
    seen = Object.assign(bed(ice(), 15), { name: "ice", receiveShadow: true }),
    beds = [first, seen],
    ids = new Map([...shapes].map(([name, g]) => [name, beds.map((b) => b.addGeometry(g))[0]])),
    place = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    one = new THREE.Vector3(1, 1, 1),
    size = new THREE.Vector3();
  const lit = Object.assign(new THREE.InstancedMesh(plain(snow.getObjectByProperty("isMesh", true)!), shine(), MOST), {
    name: "ice on snow",
    count: 0,
    visible: false,
    renderOrder: 13,
    frustumCulled: false,
  });
  let all: readonly (Carved & { id: number; fine: boolean })[] = [];
  scene.add(...beds, lit);
  return {
    show: (list: readonly Carved[]): void => {
      for (const { id } of all) for (const b of beds) b.deleteInstance(id);
      all = list.slice(0, MOST).flatMap((c) => {
        const far = ids.get(`${c.name}-far`);
        if (far === undefined) {
          console.warn("no carving", c.name);
          return [];
        }
        place.compose(at.set(c.x, c.z, -c.y), turn.setFromAxisAngle(up, c.turn + Math.PI / 2), one);
        const [id] = beds.map((b) => {
          const own = b.addInstance(far);
          b.setMatrixAt(own, place);
          return own;
        });
        return [{ ...c, id, fine: false }];
      });
      lit.count = 0;
      for (const c of all) {
        const block = plinthOf(`carved_${c.name}`);
        if (block)
          lit.setMatrixAt(
            lit.count++,
            place.compose(
              at.set(c.x, c.z - SNOW, -c.y),
              turn.setFromAxisAngle(up, c.turn + Math.PI / 2),
              size.set(block[0] + 0.5, 1, block[1] + 0.5),
            ),
          );
      }
      lit.instanceMatrix.needsUpdate = true;
    },
    step: (x: number, y: number): void => {
      let near = false;
      for (const c of all) {
        const away = Math.hypot(c.x - x, c.y - y),
          fine = away < CLOSE;
        near ||= away < SEEN;
        if (fine !== c.fine) {
          c.fine = fine;
          const id = ids.get(`${c.name}-${fine ? "near" : "far"}`) ?? 0;
          for (const b of beds) b.setGeometryIdAt(c.id, id);
        }
      }
      for (const b of beds) b.visible = near;
      lit.visible = near && uni.uNight.value > 0.03;
    },
  };
};
