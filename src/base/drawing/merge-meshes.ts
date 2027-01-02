import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { oneCopy } from "./free-after-upload.ts";

type Part = THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
interface Bucket {
  material: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  attributes: string;
  meshes: Part[];
}
const STILL = new THREE.Matrix4(),
  signature = (g: THREE.BufferGeometry): string =>
    Object.entries(g.attributes)
      .map(([name, at]) => `${name}:${at.itemSize}:${at.normalized ? 1 : 0}`)
      .sort()
      .join("|"),
  keep = (child: THREE.Object3D): child is Part => {
    if (!(child instanceof THREE.Mesh) || child instanceof THREE.InstancedMesh) return false;
    if (Array.isArray(child.material) || child.children.length || !child.visible) return false;
    const rule = Object.getOwnPropertyDescriptor(child, "visible");
    if (rule?.get || rule?.set) return false;
    if (Object.keys(child.geometry.morphAttributes).length) return false;
    return Boolean(child.geometry.attributes.position);
  },
  mergeBucket = (bucket: Bucket): THREE.Mesh | null => {
    const flat = bucket.meshes.some((m) => !m.geometry.index),
      parts = bucket.meshes.map((m) => {
        let g = m.geometry,
          temp = false;
        if (flat && g.index) {
          g = g.toNonIndexed();
          temp = true;
        }
        m.updateMatrix();
        if (!m.matrix.equals(STILL)) {
          if (!temp) {
            g = g.clone();
            temp = true;
          }
          g.applyMatrix4(m.matrix);
        }
        return { g, temp };
      }),
      merged = mergeGeometries(parts.map(({ g }) => g));
    for (const { g, temp } of parts) if (temp) g.dispose();
    if (!merged) return null;
    for (const mesh of bucket.meshes) mesh.geometry.dispose();
    const mesh = new THREE.Mesh(oneCopy(merged), bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    return mesh;
  },
  same = (bucket: Bucket, child: Part, attributes: string): boolean =>
    bucket.material === child.material &&
    bucket.castShadow === child.castShadow &&
    bucket.receiveShadow === child.receiveShadow &&
    bucket.attributes === attributes,
  bucketsOf = (children: THREE.Object3D[]): Bucket[] => {
    const buckets: Bucket[] = [];
    for (const child of children) {
      if (!keep(child)) continue;
      const attributes = signature(child.geometry),
        found = buckets.find((b) => same(b, child, attributes));
      if (found) found.meshes.push(child);
      else
        buckets.push({
          material: child.material,
          castShadow: child.castShadow,
          receiveShadow: child.receiveShadow,
          attributes,
          meshes: [child],
        });
    }
    return buckets;
  },
  replacementOf = (buckets: Bucket[]): Map<THREE.Object3D, THREE.Mesh | null> => {
    const replacement = new Map<THREE.Object3D, THREE.Mesh | null>();
    for (const bucket of buckets) {
      if (bucket.meshes.length < 2) continue;
      const merged = mergeBucket(bucket);
      if (!merged) continue;
      replacement.set(bucket.meshes[0], merged);
      for (const mesh of bucket.meshes.slice(1)) replacement.set(mesh, null);
    }
    return replacement;
  },
  copy = (group: THREE.Group, out: THREE.Group): void => {
    out.name = group.name;
    out.position.copy(group.position);
    out.quaternion.copy(group.quaternion);
    out.scale.copy(group.scale);
    const rule = Object.getOwnPropertyDescriptor(group, "visible");
    if (rule?.get || rule?.set) Object.defineProperty(out, "visible", rule);
    else out.visible = group.visible;
  };
export const joined = (group: THREE.Group): THREE.Group => {
  const out = new THREE.Group();
  copy(group, out);
  const replacement = replacementOf(bucketsOf(group.children));
  for (const child of [...group.children]) {
    if (!replacement.has(child)) out.add(child);
    else {
      const next = replacement.get(child);
      if (next) out.add(next);
    }
  }
  return out;
};
