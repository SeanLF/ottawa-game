import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Thin } from "./thin.ts";
import sides from "./landmark-sides.json" with { type: "json" };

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

interface Cheaper {
  shade: (g: THREE.BufferGeometry, place: THREE.Matrix4) => THREE.BufferGeometry | undefined;
  thins: (g: THREE.BufferGeometry, place: THREE.Matrix4) => Thin[];
}
const pieces = (
  { geometry: g, matrixWorld }: Part,
  material: THREE.Material,
  runs: typeof import("../design/pieces.ts").runs,
  oneCopy: (g: THREE.BufferGeometry) => THREE.BufferGeometry,
  { shade, thins }: Cheaper,
): (() => THREE.Mesh)[] =>
  runs(g.index?.array ?? Uint32Array.from({ length: g.attributes.position.count }, (_, k) => k), MOST).map(
    ({ from, to, low, high }) =>
      () => {
        const own = new THREE.BufferGeometry(),
          shared = new Map<THREE.InterleavedBuffer, THREE.InterleavedBuffer>(),
          list = (g.index?.array ?? Uint32Array.from({ length: to }, (_, k) => k)).slice(from, to);
        for (const [name, a] of Object.entries(g.attributes)) {
          if (a instanceof THREE.InterleavedBufferAttribute) {
            const { array, stride } = a.data,
              part =
                shared.get(a.data) ?? new THREE.InterleavedBuffer(array.subarray(low * stride, high * stride), stride);
            shared.set(a.data, part);
            own.setAttribute(name, new THREE.InterleavedBufferAttribute(part, a.itemSize, a.offset, a.normalized));
          } else
            own.setAttribute(
              name,
              new THREE.BufferAttribute(
                a.array.subarray(low * a.itemSize, high * a.itemSize),
                a.itemSize,
                a.normalized,
              ),
            );
        }
        const mine = high - low < 65536 ? new Uint16Array(list.length) : new Uint32Array(list.length);
        list.forEach((at, k) => {
          mine[k] = at - low;
        });
        own.setIndex(new THREE.BufferAttribute(mine, 1));
        own.computeBoundingSphere();
        const casts = shade(own, matrixWorld),
          thin = thins(own, matrixWorld),
          mesh = new THREE.Mesh(oneCopy(own), material);
        mesh.applyMatrix4(matrixWorld);
        mesh.castShadow = mesh.receiveShadow = !material.transparent;
        mesh.userData.casts = casts;
        if (thin.length) mesh.userData.thin = { whole: mesh.geometry, thin };
        return mesh;
      },
  );

export const loadLevel = async (file: string, tag: Level): Promise<LevelModel> => {
  const [
    { modelOf },
    { fileOf, coursed },
    { clear, glass, glow, panes },
    { named },
    names,
    { runs },
    { oneCopy },
    { glassy, solid },
    { MeshoptSimplifier },
    { shadeMesh },
    { thinner, thins: thinned },
    { phone },
  ] = await Promise.all([
    import("../packed/binary.ts"),
    import("../stone/coursed.ts"),
    import("../design/glass.ts"),
    import("../design/panes.ts"),
    import("../design/parts.json"),
    import("../design/pieces.ts"),
    import("../draw/onecopy.ts"),
    import("../parts/skin.ts"),
    import("meshoptimizer"),
    import("./shade-mesh.ts"),
    import("./thin.ts"),
    import("../detail/settings.ts"),
  ]);
  await MeshoptSimplifier.ready;
  const shade = (g: THREE.BufferGeometry, place: THREE.Matrix4) =>
    phone ? shadeMesh(MeshoptSimplifier, g, place, oneCopy) : undefined;
  const thins = (g: THREE.BufferGeometry, place: THREE.Matrix4) =>
    phone && tag !== "far" && thinned(file) ? thinner(MeshoptSimplifier, g, place, oneCopy) : [];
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
  const ready: THREE.Mesh[] = [];
  let since = performance.now();
  for (const [k, o] of parts.entries()) {
    if (tag === "far") o.geometry.deleteAttribute("normal");
    const flat = !(o.geometry as THREE.BufferGeometry).attributes.normal;
    if (o.material.name !== right[k]) {
      o.material = o.material.clone();
      o.material.name = right[k];
    }
    if (/^glass/.test(right[k])) panes(o);
    for (const cut of pieces(o, dress(o.material, flat, file), runs, oneCopy, { shade, thins })) {
      ready.push(cut());
      if (performance.now() - since > BITE) {
        await rest();
        since = performance.now();
      }
    }
  }
  group.add(...ready);
  return { group, meshes: ready };
};
