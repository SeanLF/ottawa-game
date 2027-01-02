import * as THREE from "three";
import shapes from "../../../public/trees/shapes.json" with { type: "json" };
import itemsData from "./items.json" with { type: "json" };

export const SEE: Record<string, string> = {
  "low-card": "Plants and pots",
  "low-near": "Plants and pots",
  "low-turf": "Plants and pots",
  "low-core": "Plants and pots",
  "shrub near": "Plants and pots",
  "shrub far": "Plants and pots",
  "shrub middle": "Plants and pots",
  "shrub speck": "Plants and pots",
  "shrub-shade": "Plants and pots",
  sign: "Signs and boards",
};
export const shrubPiece = async (key: string): Promise<THREE.Object3D> => {
  const { shrubObject } = await import("../../place/nature/plants/shrubs.ts"),
    size = itemsData.shrubs.shrub,
    mesh = await shrubObject("shrub", size[0], size[1]);
  const group = new THREE.Group();
  group.name = key;
  group.add(mesh);
  return group;
};
export const treePiece = async (key: string, kind: "maple" | "spruce"): Promise<THREE.Object3D> => {
  const { treeOf } = await import("../../place/nature/plants/tree-beds.ts"),
    wide = (shapes as Record<string, { wide: number }>)[kind].wide,
    group = await treeOf(kind, 5, 5 * wide);
  group.name = key;
  return group;
};
export const flagPiece = async (key: string): Promise<THREE.Object3D> => {
  const { flagCloth, flagMaterial, flagRows } = await import("../../base/drawing/shader-nodes/flag.ts"),
    mesh = new THREE.Mesh(flagCloth(true, flagRows.furniture), flagMaterial()),
    group = new THREE.Group();
  mesh.position.set(-1.3, 0.9, 0);
  group.name = key;
  group.add(mesh);
  return group;
};
export const coverPiece = async (key: string): Promise<THREE.Object3D> => {
  const [{ coverMaterial }, { FIRST }] = await Promise.all([
      import("../../place/street/furniture/ground-covers.ts"),
      import("../../base/drawing/covers-art.ts"),
    ]),
    geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    marks = new Float32Array([0, 1, 2, 3].flatMap(() => [0, FIRST, 0, 0.5]));
  geometry.setAttribute("mark", new THREE.BufferAttribute(marks, 4));
  const mesh = new THREE.Mesh(geometry, coverMaterial()),
    group = new THREE.Group();
  mesh.position.y = 0.1;
  mesh.scale.setScalar(2.4);
  group.name = key;
  group.add(mesh);
  return group;
};
