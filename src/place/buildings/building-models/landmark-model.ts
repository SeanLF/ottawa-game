import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import sides from "./landmark-sides.json" with { type: "json" };
import type { Cut } from "./mesh-cutting.ts";

export type Level = "close" | "near" | "mid" | "far";
interface Part extends THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {}
export interface LevelModel {
  group: THREE.Group;
  meshes: THREE.Mesh[];
}
const MOST = 16_000,
  BITE = 5,
  loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  surface: Record<string, Partial<THREE.MeshStandardMaterialParameters>> = {
    gold: { roughness: 0.3, metalness: 0.9 },
    copper_green: { roughness: 0.7 },
    copper_brown: { roughness: 0.6 },
    iron: { roughness: 0.6, metalness: 0.4 },
    room: { roughness: 1 },
  },
  made = new Map<string, THREE.Material>(),
  sheets = new Set(Object.values(sides.sheets).flat()),
  winding: Readonly<Record<string, readonly string[]>> = sides.winding.models;
let special: Record<string, () => THREE.MeshStandardMaterial> = {};
const rest = () =>
  new Promise<void>((go) => {
    setTimeout(go);
  });
const breaths = () => {
  let since = performance.now();
  return async (): Promise<void> => {
    if (performance.now() - since <= BITE) return;
    await rest();
    since = performance.now();
  };
};

export const dress = (material: THREE.Material, flat: boolean, file = ""): THREE.Material => {
  const both = sheets.has(material.name) || winding[file]?.includes(material.name),
    side = both ? THREE.DoubleSide : material.side,
    key = JSON.stringify([material.name, flat, side]),
    old = made.get(key);
  if (old) return old;
  const m = special[material.name]?.() ?? (material as THREE.MeshStandardMaterial);
  m.vertexColors = !/^glass/.test(material.name);
  if (material === m && !m.transparent) m.defines = { ...m.defines, SOLID: "" };
  m.side = side;
  Object.assign(m, surface[material.name] ?? (material === m ? { roughness: 0.85 } : {}));
  m.flatShading = flat;
  m.userData.dressed = true;
  made.set(key, m);
  return m;
};

export const isDressed = (material: THREE.Material): boolean => material.userData.dressed === true;

const JOINED: readonly Level[] = ["mid", "far"];
const standing = (
  { shape, shade }: Cut,
  material: THREE.Material,
  place: THREE.Matrix4,
  oneCopy: (g: THREE.BufferGeometry) => THREE.BufferGeometry,
): THREE.Mesh => {
  const mesh = new THREE.Mesh(oneCopy(shape), material);
  mesh.applyMatrix4(place);
  mesh.castShadow = mesh.receiveShadow = !material.transparent;
  mesh.userData.casts = shade && oneCopy(shade);
  return mesh;
};

export const loadLevel = async (file: string, tag: Level): Promise<LevelModel> => {
  const [
    { modelOf },
    { fileOf, coursed },
    { clear, glass, glow, panes },
    { named },
    names,
    { cuts },
    { oneCopy },
    { glassy, solid },
    { MeshoptSimplifier },
    { shadeMesh },
    { phone },
  ] = await Promise.all([
    import("../../../base/asset-loading/binary.ts"),
    import("../../ground/stone-paving/coursed-stone.ts"),
    import("../../../base/design/glass-materials.ts"),
    import("../../../base/design/window-grouping.ts"),
    import("../../../base/design/module-geometry.json"),
    import("./mesh-cutting.ts"),
    import("../../../base/drawing/free-after-upload.ts"),
    import("../landmarks/landmark-materials.ts"),
    import("meshoptimizer"),
    import("./shadow-proxy.ts"),
    import("../../../base/quality/settings.ts"),
  ]);
  await MeshoptSimplifier.ready;
  const shade = (g: THREE.BufferGeometry, place: THREE.Matrix4) =>
    phone ? shadeMesh(MeshoptSimplifier, g, place) : undefined;
  special = {
    glass_window: glass,
    glass_clear: clear,
    glow,
    parts_solid: solid,
    parts_glass: glassy,
    parts_clear: clear,
    parts_lamp: glow,
    sandstone_coursed: coursed,
  };
  const { scene: whole } = (await modelOf(loader, `/models/${fileOf(file, tag)}.glb`)) as { scene: THREE.Group },
    group = new THREE.Group(),
    parts: Part[] = [];
  whole.updateMatrixWorld(true);
  whole.traverse((o) => {
    if (o instanceof THREE.Mesh) parts.push(o as Part);
  });
  const right = named(
    parts.map(({ material: { name, color } }) => ({ name, white: color.r + color.g + color.b === 3 })),
    (names.default as Record<string, string[]>)[file] ?? [],
  );
  const ready: THREE.Mesh[] = [],
    breath = breaths();
  for (const [k, o] of parts.entries()) {
    if (tag === "far") o.geometry.deleteAttribute("normal");
    const flat = !(o.geometry as THREE.BufferGeometry).attributes.normal;
    if (o.material.name !== right[k]) {
      o.material = o.material.clone();
      o.material.name = right[k];
    }
    if (/^glass/.test(right[k])) panes(o);
    const material = dress(o.material, flat, file);
    for (const cut of cuts(o.geometry, { most: MOST, whole: JOINED.includes(tag) }, (g) => shade(g, o.matrixWorld))) {
      if (cut) ready.push(standing(cut, material, o.matrixWorld, oneCopy));
      await breath();
    }
  }
  group.add(...ready);
  return { group, meshes: ready };
};
