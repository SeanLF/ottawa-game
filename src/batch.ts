import * as THREE from "three";
import { twin } from "./twin.ts";

export interface Held { bed: THREE.BatchedMesh; geometry: number; instance: number; ball: THREE.Sphere }
const beds = new Map<THREE.Material, THREE.BatchedMesh>(), still = new THREE.Matrix4(), START = { vertices: 12000, indices: 24000, pieces: 256 };
const make = (scene: THREE.Scene, m: THREE.Mesh) => {
  const bed = new THREE.BatchedMesh(START.pieces, START.vertices, START.indices, twin(m.material as THREE.Material));
  Object.assign(bed, { matrixAutoUpdate: false, matrixWorldAutoUpdate: false, castShadow: m.castShadow, receiveShadow: m.receiveShadow, customDepthMaterial: m.customDepthMaterial, renderOrder: m.renderOrder, frustumCulled: false });
  scene.add(bed);
  beds.set(m.material as THREE.Material, bed);
  return bed;
};
export const room = (bed: THREE.BatchedMesh, vertices: number, indices: number) => {
  if (bed.instanceCount >= bed.maxInstanceCount) bed.setInstanceCount(bed.maxInstanceCount * 2);
  if (bed.unusedVertexCount >= vertices && bed.unusedIndexCount >= indices) return;
  bed.optimize();
  const { position } = bed.geometry.attributes, index = bed.geometry.index, v = position?.count ?? START.vertices, i = index?.count ?? START.indices;
  if (bed.unusedVertexCount < vertices * 4 || bed.unusedIndexCount < indices * 4) bed.setGeometrySize(Math.ceil(v * 1.6 + vertices * 4), Math.ceil(i * 1.6 + indices * 4));
};
export const hold = (scene: THREE.Scene, m: THREE.Mesh): Held => {
  const bed = beds.get(m.material as THREE.Material) ?? make(scene, m), g = m.geometry;
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  if (!g.boundingSphere) g.computeBoundingSphere();
  room(bed, g.attributes.position.count, g.index?.count ?? 0);
  const geometry = bed.addGeometry(g), instance = bed.addInstance(geometry);
  bed.setMatrixAt(instance, still);
  return { bed, geometry, instance, ball: g.boundingSphere ?? new THREE.Sphere() };
};
export const rowsOf = ({ bed, geometry }: Held, name: string): THREE.TypedArray => { const { array, itemSize } = bed.geometry.getAttribute(name), { vertexStart, vertexCount } = bed.getGeometryRangeAt(geometry)!; return array.subarray(vertexStart * itemSize, (vertexStart + vertexCount) * itemSize); };
export const isOf = ({ bed }: Held, m: THREE.Material): boolean => beds.get(m) === bed;
const GONE = -1;
/** three gives a freed number to the next piece, so a released piece forgets its own and can no longer hide someone else's. */
export const release = (h: Held) => { if (h.instance === GONE) return; h.bed.deleteGeometry(h.geometry); h.instance = GONE; };
export const appear = ({ bed, instance }: Pick<Held, "bed" | "instance">, on: boolean) => { if (instance !== GONE) bed.setVisibleAt(instance, on); };
export const gather = (scene: THREE.Scene, group: THREE.Object3D, keys: ReadonlySet<string>): Held[] => {
  const mine = group.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && !Array.isArray(o.material) && keys.has(o.material.customProgramCacheKey()));
  return mine.map((m) => { group.remove(m); return hold(scene, m); });
};
