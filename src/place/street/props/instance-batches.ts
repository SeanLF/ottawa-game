import * as THREE from "three";
import type { Mesh } from "../../../base/core/hull-slicing.ts";
import { room } from "../../../base/drawing/batch.ts";
import { together } from "../../../base/drawing/merged-draws.ts";
import type { World } from "./prop-rows.ts";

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
  together(mesh);
  scene.add(mesh);
  return bed;
};
export const shapeIn = (bed: Bed, key: string, g: THREE.BufferGeometry | null): number | null => {
  const had = bed.ids.get(key);
  if (had !== undefined) return had;
  if (!g?.index) return null;
  room(bed.mesh, g.attributes.position.count, g.index.count);
  const id = bed.mesh.addGeometry(g);
  bed.ids.set(key, id);
  return id;
};
export const waitingFor = (bed: Bed, key: string, waiting?: readonly Bed[]): readonly Bed[] | undefined => {
  if (bed.ids.has(key) || waiting?.includes(bed)) return waiting;
  return waiting ? [...waiting, bed] : [bed];
};
export const want = (
  pending: Map<string, readonly Bed[]>,
  bed: Bed,
  key: string,
  fetchShape: (key: string) => Promise<THREE.BufferGeometry>,
): Promise<void> | undefined => {
  const before = pending.get(key),
    next = waitingFor(bed, key, before);
  if (!next || next === before) return;
  pending.set(key, next);
  if (before) return;
  const fill = async () => {
    const g = await fetchShape(key);
    for (const target of pending.get(key)!) shapeIn(target, key, g);
    pending.delete(key);
  };
  return fill();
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
