import * as THREE from "three/webgpu";

type Coloured = THREE.Material & Partial<Pick<THREE.MeshStandardMaterial, "color" | "map" | "roughness" | "metalness">>;
const made = new WeakMap<THREE.Material, THREE.NodeMaterial | null>(),
  absent = new Map<string, number>();
export const nameOf = (m: THREE.Material, o: THREE.Object3D): string => {
  const key = m.name || m.customProgramCacheKey();
  return key && key.length < 40 && !key.startsWith("onBefore") ? key : `${m.type} ${o.name || o.parent?.name || ""}`;
};
const plain = (m: Coloured): THREE.NodeMaterial => {
  const next = new THREE.MeshStandardNodeMaterial({ roughness: m.roughness ?? 0.9, metalness: m.metalness ?? 0 });
  if (m.color) next.color = m.color;
  if (m.map && !m.map.isRenderTargetTexture) next.map = m.map;
  for (const name of [
    "side",
    "shadowSide",
    "vertexColors",
    "transparent",
    "opacity",
    "alphaTest",
    "depthWrite",
    "depthTest",
    "polygonOffset",
    "polygonOffsetFactor",
    "polygonOffsetUnits",
    "blending",
    "fog",
  ] as const)
    Object.assign(next, { [name]: m[name as keyof THREE.Material] });
  return next;
};
export const dressed = (m: THREE.Material, o: THREE.Object3D): THREE.NodeMaterial | null => {
  if ("isNodeMaterial" in m) return m as THREE.NodeMaterial;
  const had = made.get(m);
  if (had !== undefined) return had;
  const drawn = m.type === "ShaderMaterial" || m.type === "RawShaderMaterial" ? null : plain(m);
  if (!drawn) absent.set(nameOf(m, o), (absent.get(nameOf(m, o)) ?? 0) + 1);
  made.set(m, drawn);
  return drawn;
};
export const missing = (): Record<string, number> => Object.fromEntries(absent);
