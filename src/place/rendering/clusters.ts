import { createMeshlets, type Meshlets } from "three/addons/utils/MeshletGeometryUtils.js";
import * as THREE from "three/webgpu";

interface List {
  name: string;
  array: THREE.TypedArray;
  itemSize: number;
  normalized: boolean;
}
export interface Shape {
  lists: List[];
  index: THREE.TypedArray | null;
}
type Told = Omit<
  Meshlets,
  | "geometry"
  | "boundingSphere"
  | "boundingBox"
  | "position"
  | "normal"
  | "uv"
  | "hasAttribute"
  | "attribute"
  | "indexBuffer"
  | "chunkBounds"
  | "chunkCone"
  | "lodOffsets"
>;
export type Clusters = Told & { sphere: number[]; box: number[] };
export const shapeOf = ({ attributes, index }: THREE.BufferGeometry): Shape | null => {
  const all = Object.entries(attributes);
  if (!attributes.position || !attributes.normal || index?.array.length === 0) return null;
  if (!all.every(([, a]) => a instanceof THREE.BufferAttribute && a.array.length)) return null;
  return {
    lists: all.map(([name, { array, itemSize, normalized }]) => ({ name, array, itemSize, normalized })),
    index: index?.array ?? null,
  };
};
export const clustered = ({ lists, index }: Shape): Clusters => {
  const geometry = new THREE.BufferGeometry();
  for (const { name, array, itemSize, normalized } of lists)
    geometry.setAttribute(name, new THREE.BufferAttribute(array, itemSize, normalized));
  if (index) geometry.setIndex(new THREE.BufferAttribute(index, 1));
  const {
    boundingSphere: { center, radius },
    boundingBox: { min, max },
    position: _position,
    normal: _normal,
    uv: _uv,
    hasAttribute: _has,
    attribute: _attribute,
    indexBuffer: _index,
    chunkBounds: _bounds,
    chunkCone: _cone,
    lodOffsets: _offsets,
    geometry: _geometry,
    ...told
  } = createMeshlets(geometry);
  return { ...told, sphere: [...center.toArray(), radius], box: [...min.toArray(), ...max.toArray()] };
};
export const revived = ({ sphere, box, ...told }: Clusters, geometry: THREE.BufferGeometry) => ({
  ...told,
  lodOffsetValues: told.lodOffsetValues.map(({ x, y, z, w }) => new THREE.Vector4(x, y, z, w)),
  geometry,
  boundingSphere: new THREE.Sphere(new THREE.Vector3(...sphere), sphere[3]),
  boundingBox: new THREE.Box3().setFromArray(box),
});
