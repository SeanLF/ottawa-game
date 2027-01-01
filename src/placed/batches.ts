import * as THREE from "three";
import type { Mesh } from "../core/outline.ts";
import { room } from "../draw/batch.ts";
import type { World } from "./rows.ts";

export interface Bed {
  world: World;
  mesh: THREE.BatchedMesh;
  ids: Map<string, number>;
}
const PIECES = 16384,
  START = { vertices: 30000, indices: 65000 };
export const bedOf = (scene: THREE.Scene, world: World, material: THREE.Material): Bed => {
  const mesh = new THREE.BatchedMesh(PIECES, START.vertices, START.indices, material),
    bed = { world, mesh, ids: new Map<string, number>() };
  Object.assign(mesh, {
    castShadow: true,
    receiveShadow: true,
    visible: false,
    perObjectFrustumCulled: false,
    sortObjects: false,
    matrixAutoUpdate: false,
    matrixWorldAutoUpdate: false,
  });
  scene.add(mesh);
  return bed;
};
export const shapeIn = (
  bed: Bed,
  key: string,
  shapes: ReadonlyMap<string, THREE.BufferGeometry | null>,
): number | null => {
  const had = bed.ids.get(key),
    g = shapes.get(key);
  if (had !== undefined) return had;
  if (!g?.index) return null;
  room(bed.mesh, g.attributes.position.count, g.index.count);
  const id = bed.mesh.addGeometry(g);
  bed.ids.set(key, id);
  return id;
};
export const outlineOf = (mesh: THREE.BatchedMesh, id: number): Mesh => {
  const { indexStart, indexCount } = mesh.getGeometryRangeAt(id),
    { attributes, index } = mesh.geometry;
  return { at: attributes.position.array, index: index!.array.subarray(indexStart, indexStart + indexCount) };
};
export const addSlot = (bed: Bed, id: number, matrix: THREE.Matrix4): number => {
  const instance = bed.mesh.addInstance(id);
  bed.mesh.setMatrixAt(instance, matrix);
  bed.mesh.boundingSphere = null;
  bed.mesh.visible = true;
  return instance;
};
export const setSlot = (bed: Bed, instance: number, id: number): void => {
  bed.mesh.setGeometryIdAt(instance, id);
  bed.mesh.boundingSphere = null;
};
