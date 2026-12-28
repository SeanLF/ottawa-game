import * as THREE from "three";
import shapes from "../../public/trees/shapes.json" with { type: "json" };
import itemsData from "./items.json" with { type: "json" };

const SHRUB_KIND: Record<string, string> = {
  shrub: "shrub",
  "shrub near": "shrub",
  "shrub far": "lilac",
  "shrub middle": "dogwood",
  "shrub speck": "mound",
  "shrub-shade": "willow",
};
export const SHRUBS = new Set(Object.keys(SHRUB_KIND));
export const SEE: Record<string, string> = {
  "low-card": "Plants and pots",
  "low-near": "Plants and pots",
  sign: "Signs and boards",
};
export const shrubPiece = async (key: string): Promise<THREE.Object3D> => {
  const { shrubObject } = await import("../green/shrubs.ts"),
    kind = SHRUB_KIND[key] ?? "shrub",
    size = (itemsData.shrubs as unknown as Record<string, [number, number]>)[kind] ?? [1.2, 1.4],
    mesh = await shrubObject(kind, size[0], size[1]);
  const group = new THREE.Group();
  group.name = key;
  group.add(mesh);
  return group;
};
export const treePiece = async (key: string, kind: "maple" | "spruce"): Promise<THREE.Object3D> => {
  const { treeOf } = await import("../green/grove.ts"),
    wide = (shapes as Record<string, { wide: number }>)[kind].wide,
    group = await treeOf(kind, 5, 5 * wide);
  group.name = key;
  return group;
};
export const flagPiece = async (key: string): Promise<THREE.Object3D> => {
  const { flagCloth, flagMaterial } = await import("../furniture/flag.ts"),
    mesh = new THREE.Mesh(flagCloth("ca", true), flagMaterial()),
    group = new THREE.Group();
  mesh.position.set(-1.3, 0.9, 0);
  group.name = key;
  group.add(mesh);
  return group;
};
export const coverPiece = async (key: string): Promise<THREE.Object3D> => {
  const [{ coverMaterial }, { FIRST }] = await Promise.all([
      import("../furniture/covers.ts"),
      import("../draw/covers-art.ts"),
    ]),
    geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    marks = new Float32Array([0, FIRST, 0, 0.5]);
  geometry.setAttribute("mark", new THREE.BufferAttribute(marks, 4));
  const mesh = new THREE.Mesh(geometry, coverMaterial()),
    group = new THREE.Group();
  mesh.position.y = 0.1;
  mesh.scale.setScalar(2.4);
  group.name = key;
  group.add(mesh);
  return group;
};
