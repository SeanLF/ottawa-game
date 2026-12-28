import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { furniture } from "../furniture";
import data from "./corner.json" with { type: "json" };
import { type Placement, shop } from "./corner-shop.ts";
import { counter, flagpole, house, hut, sign } from "./corner-buildings.ts";
import { oldBuilders } from "./corner-old.ts";

export type Furniture = Awaited<ReturnType<typeof furniture>>;
export type Row = "new" | "before";

interface SurfaceRow {
  color: string;
  tile?: number;
  roughness?: number;
  metal?: number;
  transparent?: boolean;
  opacity?: number;
  emissive?: string;
  emissiveIntensity?: number;
}

export interface Config {
  origin: [number, number];
  rows: Record<Row, [number, number]>;
  field: { x: number; y: number; width: number; height: number; level: number };
  view: { at: [number, number]; look: number; tilt: number };
  surfaces: Record<string, SurfaceRow>;
  shapes: Record<string, { size: [number, number, number]; surface: string }>;
  placements: Placement[];
  before: Placement[];
}

export interface Catalogue {
  rows: Map<string, { id: string; size: [number, number, number]; replaces?: string }>;
  replacements: Map<string, string>;
  loader: {
    loadAsync: (url: string) => Promise<{ scene: THREE.Group }>;
  };
}

export interface Built {
  tiles: Map<string, number>;
  materials: Map<string, THREE.MeshStandardMaterial>;
  catalogue: Catalogue | null;
  stock: Furniture | null;
  lights: { light: THREE.PointLight; base: number; day: number }[];
  glow: THREE.MeshStandardMaterial[];
  flags: Floating[];
  seed: number;
  scene: THREE.Scene;
  pending: { id: string; group: THREE.Group }[];
}

export interface Floating {
  mesh: THREE.Mesh;
  base: Float32Array;
  width: number;
  height: number;
}

export const cfg = data as unknown as Config,
  factory = (seed: number) => seed;

const readTiles = (rows: unknown): Map<string, number> => {
  const tiles = new Map<string, number>(),
    list = Array.isArray(rows)
      ? rows
      : Object.entries(rows as Record<string, unknown>).map(([id, value]) => ({ id, ...(value as object) }));
  for (const row of list as { id?: string; size?: number | number[] }[]) {
    if (!row.id || row.size === undefined) continue;
    const size = Array.isArray(row.size) ? row.size[0] : row.size;
    if (typeof size === "number" && size > 0) tiles.set(row.id, size);
  }
  return tiles;
};

export const buildTiles = async (): Promise<Map<string, number>> => {
  try {
    const response = await fetch("/models/catalogue/surfaces/surfaces.json", { cache: "no-cache" });
    if (!response.ok) return new Map();
    return readTiles(await response.json());
  } catch {
    return new Map();
  }
};

const loadMaps = async (id: string, material: THREE.MeshStandardMaterial): Promise<void> => {
  const base = `/models/catalogue/surfaces/${id}`;
  try {
    const loader = new THREE.TextureLoader(),
      [colour, normal, arm] = await Promise.all(
        ["color", "normal", "arm"].map((name) => loader.loadAsync(`${base}/${name}.webp`)),
      );
    for (const texture of [colour, normal, arm]) {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.anisotropy = 8;
    }
    colour.colorSpace = THREE.SRGBColorSpace;
    material.map = colour;
    material.normalMap = normal;
    material.aoMap = arm;
    material.roughnessMap = arm;
    material.metalnessMap = arm;
    material.color.set("#ffffff");
    material.roughness = 1;
    material.metalness = 1;
    material.needsUpdate = true;
  } catch {
    material.needsUpdate = true;
  }
};

export const kit = (built: Built) => {
  const tileOf = (surface: string): number => built.tiles.get(surface) ?? cfg.surfaces[surface]?.tile ?? 1;
  const material = (surface: string): THREE.MeshStandardMaterial => {
    const had = built.materials.get(surface);
    if (had) return had;
    const row = cfg.surfaces[surface] ?? { color: "#808080", roughness: 0.8 },
      made = new THREE.MeshStandardMaterial({
        color: row.color,
        roughness: row.roughness ?? 0.8,
        metalness: row.metal ?? 0,
        transparent: row.transparent ?? false,
        opacity: row.opacity ?? 1,
        emissive: row.emissive ?? "#000000",
        emissiveIntensity: row.emissiveIntensity ?? 0,
      });
    if (row.transparent) made.depthWrite = false;
    made.name = `corner ${surface}`;
    built.materials.set(surface, made);
    if (row.emissive) built.glow.push(made);
    void loadMaps(surface, made);
    return made;
  };
  const stretch = (geometry: THREE.BufferGeometry, across: number, high: number, surface: string) => {
    const uv = geometry.getAttribute("uv"),
      tile = tileOf(surface);
    if (uv) for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * (across / tile), uv.getY(i) * (high / tile));
    return geometry;
  };
  const box = (
    ...args: [
      width: number,
      height: number,
      depth: number,
      surface: string,
      x: number,
      y: number,
      z: number,
      bevel?: number,
    ]
  ): THREE.Mesh => {
    const [width, height, depth, surface, x, y, z, bevel = 0.025] = args;
    const radius = Math.min(bevel, width / 2, height / 2, depth / 2),
      geometry =
        radius > 0.004
          ? new RoundedBoxGeometry(width, height, depth, 1, radius)
          : new THREE.BoxGeometry(width, height, depth);
    stretch(geometry, Math.max(width, depth), height, surface);
    const mesh = new THREE.Mesh(geometry, material(surface));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = surface;
    return mesh;
  };
  const flat = (
    ...args: [width: number, depth: number, surface: string, x: number, y: number, z: number]
  ): THREE.Mesh => {
    const [width, depth, surface, x, y, z] = args,
      geometry = stretch(new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2), width, depth, surface),
      mesh = new THREE.Mesh(geometry, material(surface));
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.name = surface;
    return mesh;
  };
  const tube = (
    ...args: [radius: number, height: number, surface: string, x: number, y: number, z: number, segments?: number]
  ): THREE.Mesh => {
    const [radius, height, surface, x, y, z, segments = 12] = args;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.08, height, segments), material(surface));
    mesh.position.set(x, y + height / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = surface;
    return mesh;
  };
  const lamp = (
    ...args: [parent: THREE.Group, x: number, y: number, z: number, colour: number, base: number, day: number]
  ) => {
    const [parent, x, y, z, colour, base, day] = args;
    const light = new THREE.PointLight(colour, 0, 9, 2);
    light.position.set(x, y, z);
    parent.add(light);
    built.lights.push({ light, base, day });
  };
  return { material, stretch, box, flat, tube, lamp, tileOf };
};

const fallback = (built: Built, tools: ReturnType<typeof kit>, id: string): THREE.Group => {
  const group = new THREE.Group(),
    row = cfg.shapes[id] ?? { size: [0.6, 0.6, 0.6], surface: "wood-planks" },
    [w, h, d] = row.size;
  group.add(tools.box(w, h, d, row.surface, 0, h / 2, 0, Math.min(0.04, w * 0.1, h * 0.1, d * 0.1)));
  group.name = id;
  return group;
};

export const loadCatalogue = async (): Promise<Catalogue | null> => {
  try {
    const response = await fetch("/models/catalogue/catalogue.json", { cache: "no-cache" });
    if (!response.ok) return null;
    const rows = (await response.json()) as { id: string; size: [number, number, number]; replaces?: string }[],
      [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
        import("three/addons/loaders/GLTFLoader.js"),
        import("three/addons/libs/meshopt_decoder.module.js"),
      ]);
    return {
      rows: new Map(rows.map((row) => [row.id, row])),
      replacements: new Map(rows.flatMap((row) => (row.replaces ? [[row.replaces, row.id] as const] : []))),
      loader: new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    };
  } catch {
    return null;
  }
};

const models = new Map<string, Promise<THREE.Group>>();
const modelId = (built: Built, id: string): string => built.catalogue?.replacements.get(id) ?? id;

const template = (built: Built, id: string): Promise<THREE.Group> | null => {
  const catalogue = built.catalogue,
    real = modelId(built, id);
  if (!catalogue?.rows.has(real)) return null;
  let loading = models.get(real);
  if (!loading) {
    loading = catalogue.loader.loadAsync(`/models/catalogue/${real}.glb`).then(({ scene }) => scene);
    models.set(real, loading);
  }
  return loading;
};

const model = async (built: Built, tools: ReturnType<typeof kit>, id: string): Promise<THREE.Group> => {
  const loading = template(built, id);
  if (!loading) return fallback(built, tools, id);
  try {
    const group = (await loading).clone(true);
    group.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
    group.name = id;
    return group;
  } catch {
    return fallback(built, tools, id);
  }
};

const settle = async (built: Built, tools: ReturnType<typeof kit>, root: THREE.Group): Promise<void> => {
  const own = built.pending;
  built.pending = [];
  if (!own.length) return;
  root.updateMatrixWorld(true);
  const groups = Map.groupBy(own, (item) => modelId(built, item.id));
  for (const [real, list] of groups) {
    if (list.length === 1) {
      list[0].group.add(await model(built, tools, list[0].id));
      continue;
    }
    const loading = template(built, list[0].id);
    if (!loading) {
      for (const item of list) item.group.add(fallback(built, tools, item.id));
      continue;
    }
    const scene = (await loading).clone(true),
      inverse = root.matrixWorld.clone().invert(),
      meshes: { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[]; matrix: THREE.Matrix4 }[] =
        [];
    scene.updateMatrixWorld(true);
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      meshes.push({ geometry: mesh.geometry, material: mesh.material, matrix: mesh.matrixWorld.clone() });
    });
    for (const { geometry, material, matrix } of meshes) {
      const instanced = new THREE.InstancedMesh(geometry, material, list.length);
      instanced.castShadow = true;
      instanced.receiveShadow = true;
      instanced.name = real;
      list.forEach((item, k) => {
        const placed = inverse.clone().multiply(item.group.matrixWorld).multiply(matrix);
        instanced.setMatrixAt(k, placed);
      });
      instanced.instanceMatrix.needsUpdate = true;
      root.add(instanced);
    }
  }
};

const ground = (built: Built, tools: ReturnType<typeof kit>): THREE.Group => {
  const group = new THREE.Group(),
    { flat, box } = tools;
  group.name = "corner ground";
  group.add(flat(30, 22, "asphalt", 0, -0.12, 0));
  group.add(flat(24, 18, "slabs", -3, 0, 2));
  group.add(flat(30, 4, "cobbles", 0, -0.08, 9));
  group.add(flat(6, 18, "cobbles", 12, -0.08, 2));
  group.add(box(24, 0.18, 0.22, "limestone", -3, -0.06, 7, 0.04));
  group.add(box(0.22, 0.18, 18, "limestone", 9, -0.06, 2, 0.04));
  return group;
};

const stockNames = (stock: Furniture): Map<string, number> =>
  new Map((stock.list.kinds ?? []).map((kind, index) => [kind.name, index]));

const ownBuilders: Record<
  string,
  (built: Built, tools: ReturnType<typeof kit>, place: Placement) => THREE.Object3D | Promise<THREE.Object3D>
> = {
  ground: (built, tools) => ground(built, tools),
  house: (built, tools) => house(built, tools),
  hut: (built, tools) => hut(built, tools),
  counter: (_built, tools) => counter(tools),
  sign: (_built, tools) => sign(tools, "ByWard Market Square"),
  flagpole: (built, tools) => flagpole(built, tools),
};

const stockFor = async (built: Built, tools: ReturnType<typeof kit>, id: string): Promise<THREE.Group> => {
  const stock = built.stock,
    names = stock ? stockNames(stock) : new Map<string, number>(),
    index = names.get(id);
  if (stock && index !== undefined) {
    try {
      const object = await stock.make(index);
      object.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      });
      object.name = id;
      return object as THREE.Group;
    } catch {
      return fallback(built, tools, id);
    }
  }
  return fallback(built, tools, id);
};

const addPart = async (
  built: Built,
  tools: ReturnType<typeof kit>,
  parent: THREE.Group,
  place: Placement,
  row: Row,
): Promise<void> => {
  if (place.thing === "shop") {
    const generated = shop(place.kind ?? "", place.outline ?? { x: 0, y: 0, w: 0, d: 0 }, built.seed);
    for (const child of generated) await applyPlace(built, tools, parent, child, row);
    return;
  }
  if (row === "before" && oldBuilders[place.thing]) {
    parent.add(oldBuilders[place.thing]());
    return;
  }
  if (place.thing in ownBuilders) {
    parent.add(await ownBuilders[place.thing](built, tools, place));
    return;
  }
  if (row === "before") {
    parent.add(await stockFor(built, tools, place.thing));
    return;
  }
  if (built.catalogue?.rows.has(modelId(built, place.thing))) {
    built.pending.push({ id: place.thing, group: parent });
    return;
  }
  parent.add(await model(built, tools, place.thing));
};

export const applyPlace = async (
  built: Built,
  tools: ReturnType<typeof kit>,
  parent: THREE.Object3D,
  place: Placement,
  row: Row,
): Promise<THREE.Group> => {
  const group = new THREE.Group();
  group.position.set(place.at[0], place.up ?? 0, -place.at[1]);
  group.rotation.y = place.turn ?? 0;
  parent.add(group);
  await addPart(built, tools, group, place, row);
  if (place.thing === "lamp") tools.lamp(group, 0, 3.9, 0, 0xffd39a, 22, 0);
  if (place.thing === "lantern") tools.lamp(group, 0, 0.15, 0, 0xffa94d, 14, 0);
  for (const child of place.parts ?? []) await applyPlace(built, tools, group, child, row);
  return group;
};

export { settle };

export const countOf = (root: THREE.Object3D) => {
  let triangles = 0,
    drawCalls = 0;
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry,
      count = geometry.index ? geometry.index.count : geometry.getAttribute("position").count,
      instances = (mesh as THREE.InstancedMesh).isInstancedMesh ? ((mesh as THREE.InstancedMesh).count ?? 1) : 1;
    triangles += Math.floor(count / 3) * instances;
    drawCalls += 1;
  });
  return { triangles, drawCalls };
};
