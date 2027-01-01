import type { MeshoptSimplifier } from "meshoptimizer";
import * as THREE from "three";
import rule from "./shade-mesh.json" with { type: "json" };

export const metresOf = ({ attributes: { position } }: THREE.BufferGeometry, place: THREE.Matrix4): Float32Array => {
  const at = new THREE.Vector3(),
    metres = new Float32Array(position.count * 3);
  for (let k = 0; k < position.count; k += 1)
    at.fromBufferAttribute(position, k)
      .applyMatrix4(place)
      .toArray(metres, k * 3);
  return metres;
};
export const sharing = (shape: THREE.BufferGeometry, index: Uint32Array): THREE.BufferGeometry => {
  const own = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes)) own.setAttribute(name, attribute);
  own.setIndex(
    new THREE.BufferAttribute(shape.attributes.position.count > 65535 ? index.slice() : new Uint16Array(index), 1),
  );
  own.boundingSphere = shape.boundingSphere;
  return own;
};
export const shadeMesh = (
  simplifier: typeof MeshoptSimplifier,
  shape: THREE.BufferGeometry,
  place: THREE.Matrix4,
  keep: (shade: THREE.BufferGeometry) => THREE.BufferGeometry = (shade) => shade,
): THREE.BufferGeometry | undefined => {
  const { index } = shape;
  if (!index) return undefined;
  const metres = metresOf(shape, place),
    remap = simplifier.generatePositionRemap(metres, 3),
    welded = Uint32Array.from(index.array, (k) => remap[k]),
    [kept] = simplifier.simplify(welded, metres, 3, 0, rule.error, ["ErrorAbsolute", "Permissive", "Prune"]);
  return kept.length > index.count * rule.worth ? undefined : keep(sharing(shape, kept));
};
