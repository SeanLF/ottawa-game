import * as THREE from "three";
import { twin } from "./material-clone.ts";
import { shortNormals } from "./normals.ts";

export interface Held {
  bed: THREE.BatchedMesh;
  geometry: number;
  instance: number;
  ball: THREE.Sphere;
}
const beds = new Map<THREE.Material, THREE.BatchedMesh>(),
  still = new THREE.Matrix4(),
  START = { vertices: 12000, indices: 24000 },
  SPARE = { vertices: 12288, indices: 24576 };
const PIECES = 4096,
  NEVER = (): boolean => false;
interface Lists {
  _indirectTexture: THREE.DataTexture;
  _mergedDrawStarts: Int32Array;
  _mergedDrawCounts: Int32Array;
  _mergedDrawInstanceCounts: Int32Array;
  _mergedDrawCount: number;
  _visibilityChanged: boolean;
  _updateDrawParameters: (
    camera: THREE.Camera,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    format: "merged" | "multiDraw",
    order: THREE.DataTexture,
  ) => void;
}
export const listsOf = (bed: THREE.BatchedMesh): Lists => bed as unknown as Lists;
export const idsIn = (order: THREE.DataTexture): Uint32Array => order.image.data as unknown as Uint32Array;
const shaded = new WeakMap<THREE.BatchedMesh, Set<number>>(),
  shown = new WeakMap<THREE.BatchedMesh, Set<number>>();
const splits = (bed: THREE.BatchedMesh, absent: () => boolean): void => {
  const only = new Set<number>(),
    lists = listsOf(bed),
    update = lists._updateDrawParameters.bind(bed);
  let all = 0,
    front = 0;
  shaded.set(bed, only);
  lists._updateDrawParameters = (camera, geometry, material, format, order) => {
    const fresh = lists._visibilityChanged;
    update(camera, geometry, material, format, order);
    if (bed.perObjectFrustumCulled || bed.sortObjects) return;
    if (fresh) {
      const ids = idsIn(order),
        rows = [lists._mergedDrawStarts, lists._mergedDrawCounts, lists._mergedDrawInstanceCounts, ids];
      all = lists._mergedDrawCount;
      front = 0;
      for (let k = 0; k < all; k += 1)
        if (!only.has(ids[k])) {
          if (k !== front)
            for (const list of rows) {
              const had = list[front];
              list[front] = list[k];
              list[k] = had;
            }
          front += 1;
        }
    }
    lists._mergedDrawCount = absent() ? 0 : camera instanceof THREE.PerspectiveCamera ? front : all;
  };
};
const make = (scene: THREE.Scene, m: THREE.Mesh) => {
  const bed = new THREE.BatchedMesh(PIECES, START.vertices, START.indices, twin(m.material as THREE.Material));
  Object.assign(bed, {
    matrixAutoUpdate: false,
    matrixWorldAutoUpdate: false,
    castShadow: m.castShadow,
    receiveShadow: m.receiveShadow,
    customDepthMaterial: m.customDepthMaterial,
    renderOrder: m.renderOrder,
    visible: false,
  });
  splits(bed, (m.material as THREE.Material).userData.absent ?? NEVER);
  shown.set(bed, new Set());
  scene.add(bed);
  beds.set(m.material as THREE.Material, bed);
  return bed;
};
export const room = (bed: THREE.BatchedMesh, vertices: number, indices: number) => {
  if (bed.unusedVertexCount >= vertices && bed.unusedIndexCount >= indices) return;
  bed.optimize();
  if (bed.unusedVertexCount >= vertices && bed.unusedIndexCount >= indices) return;
  const { position } = bed.geometry.attributes,
    index = bed.geometry.index,
    v = position?.count ?? START.vertices,
    i = index?.count ?? START.indices;
  bed.setGeometrySize(
    v - bed.unusedVertexCount + vertices + SPARE.vertices,
    i - bed.unusedIndexCount + indices + SPARE.indices,
  );
};
export const hold = (scene: THREE.Scene, m: THREE.Mesh): Held => {
  const bed = beds.get(m.material as THREE.Material) ?? make(scene, m),
    g = shortNormals(m.geometry);
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  if (!g.boundingSphere) g.computeBoundingSphere();
  room(bed, g.attributes.position.count, g.index?.count ?? 0);
  const geometry = bed.addGeometry(g),
    instance = bed.addInstance(geometry);
  bed.setMatrixAt(instance, still);
  bed.boundingSphere = null;
  appear({ bed, instance }, true);
  return { bed, geometry, instance, ball: g.boundingSphere ?? new THREE.Sphere() };
};
export const rowsOf = ({ bed, geometry }: Held, name: string): THREE.TypedArray => {
  const { array, itemSize } = bed.geometry.getAttribute(name),
    { vertexStart, vertexCount } = bed.getGeometryRangeAt(geometry)!;
  return array.subarray(vertexStart * itemSize, (vertexStart + vertexCount) * itemSize);
};
const GONE = -1;
export const release = (h: Held) => {
  if (h.instance === GONE) return;
  appear(h, false);
  h.bed.deleteGeometry(h.geometry);
  h.bed.boundingSphere = null;
  shaded.get(h.bed)?.delete(h.instance);
  h.instance = GONE;
};
export const appear = ({ bed, instance }: Pick<Held, "bed" | "instance">, on: boolean) => {
  if (instance === GONE) return;
  bed.setVisibleAt(instance, on);
  const list = shown.get(bed);
  if (!list) return;
  if (on) list.add(instance);
  else list.delete(instance);
  bed.visible = list.size > 0;
};
export const shades = ({ bed, instance }: Pick<Held, "bed" | "instance">, only: boolean): void => {
  const set = shaded.get(bed);
  if (instance === GONE || !set || set.has(instance) === only) return;
  if (only) set.add(instance);
  else set.delete(instance);
  listsOf(bed)._visibilityChanged = true;
};
export const gather = (scene: THREE.Scene, group: THREE.Object3D, keys: ReadonlySet<string>): Held[] => {
  const mine = group.children.filter(
    (o): o is THREE.Mesh =>
      o instanceof THREE.Mesh &&
      !(o instanceof THREE.InstancedMesh) &&
      !Array.isArray(o.material) &&
      (keys.has(o.material.customProgramCacheKey()) || keys.has(o.material.name)),
  );
  return mine.map((m) => {
    group.remove(m);
    return hold(scene, m);
  });
};
