import type { MeshoptSimplifier } from "meshoptimizer";
import * as THREE from "three";
import rule from "./shadow-proxy.json" with { type: "json" };

export const shadeMesh = (
  simplifier: typeof MeshoptSimplifier,
  shape: THREE.BufferGeometry,
  place: THREE.Matrix4,
  keep: (shade: THREE.BufferGeometry) => THREE.BufferGeometry = (shade) => shade,
): THREE.BufferGeometry | undefined => {
  const { position } = shape.attributes,
    index = shape.index;
  if (!index) return undefined;
  const at = new THREE.Vector3(),
    metres = new Float32Array(position.count * 3);
  for (let k = 0; k < position.count; k += 1)
    at.fromBufferAttribute(position, k)
      .applyMatrix4(place)
      .toArray(metres, k * 3);
  const remap = simplifier.generatePositionRemap(metres, 3),
    welded = Uint32Array.from(index.array, (k) => remap[k]),
    [kept] = simplifier.simplify(welded, metres, 3, 0, rule.error, ["ErrorAbsolute", "Permissive", "Prune"]);
  if (kept.length > index.count * rule.worth) return undefined;
  const shade = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes)) shade.setAttribute(name, attribute);
  shade.setIndex(new THREE.BufferAttribute(position.count > 65535 ? kept.slice() : new Uint16Array(kept), 1));
  shade.boundingSphere = shape.boundingSphere;
  return keep(shade);
};
