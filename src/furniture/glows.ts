import * as THREE from "three";
import type { Light } from "../design/item-kind.ts";
import { FLOOD, GLOW } from "./forms.ts";

const BRIGHT = 0.85,
  APART = 2.5,
  MOST = 6,
  codeOf = (alpha: number): number => Math.floor((alpha * 255) / 16 + 0.02);
interface Spark {
  at: THREE.Vector3;
  colour: THREE.Color;
}
const burns = (g: THREE.BufferGeometry, whole: boolean, k: number): THREE.Color | null => {
  const { dye, color } = g.attributes,
    tint = whole ? color : dye;
  if (!whole && ![GLOW, FLOOD].includes(codeOf(dye.getW(k)))) return null;
  const colour = tint ? new THREE.Color(tint.getX(k), tint.getY(k), tint.getZ(k)) : new THREE.Color(1, 1, 1);
  return Math.max(colour.r, colour.g, colour.b) < BRIGHT ? null : colour;
};
const sparksOf = (mesh: THREE.Mesh, home: THREE.Matrix4): Spark[] => {
  const g = mesh.geometry as THREE.BufferGeometry,
    { position, dye } = g.attributes,
    whole = mesh.name === "glow",
    place = home.clone().multiply(mesh.matrixWorld);
  if (!position || !(whole || dye)) return [];
  if (mesh instanceof THREE.InstancedMesh) {
    const copy = new THREE.Matrix4();
    mesh.getMatrixAt(0, copy);
    place.multiply(copy);
  }
  return Array.from({ length: position.count }, (_, k) => k).flatMap((k) => {
    const colour = burns(g, whole, k);
    return colour ? [{ at: new THREE.Vector3().fromBufferAttribute(position, k).applyMatrix4(place), colour }] : [];
  });
};
const sparks = (object: THREE.Object3D, origin: THREE.Vector3): Spark[] => {
  const home = new THREE.Matrix4().makeTranslation(origin.clone().negate()),
    found: Spark[] = [];
  object.updateWorldMatrix(true, true);
  object.traverse((node) => {
    if (node instanceof THREE.Mesh) found.push(...sparksOf(node, home));
  });
  return found;
};
export const glowsOf = (object: THREE.Object3D, origin = new THREE.Vector3()): Light[] => {
  const all = sparks(object, origin);
  if (!all.length) return [];
  const box = new THREE.Box3().setFromPoints(all.map(({ at }) => at)),
    size = box.getSize(new THREE.Vector3()),
    long = Math.max(size.x, size.y, size.z),
    axis = size.x === long ? "x" : size.y === long ? "y" : "z",
    count = Math.min(MOST, Math.max(1, Math.round(long / APART))),
    parts = Array.from({ length: count }, (): Spark[] => []);
  for (const one of all)
    parts[Math.min(count - 1, Math.floor(((one.at[axis] - box.min[axis]) / (long || 1)) * count))].push(one);
  return parts
    .filter((part) => part.length)
    .map((part) => {
      const at = part.reduce((sum, one) => sum.add(one.at), new THREE.Vector3()).divideScalar(part.length),
        colour = part.reduce((sum, one) => sum.add(one.colour), new THREE.Color(0, 0, 0)),
        top = Math.max(colour.r, colour.g, colour.b);
      return {
        colour: `#${colour.multiplyScalar(1 / top).getHexString()}`,
        strength: 0.7,
        reach: 4,
        at: [at.x, -at.z, Math.max(0.05, at.y)],
      };
    });
};
