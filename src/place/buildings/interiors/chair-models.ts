import * as THREE from "three";
import { lighter } from "../../../base/asset-loading/compressed-textures.ts";
import data from "./chair-models.json" with { type: "json" };
import type { Setting } from "./seats.ts";

export type Seated = "chair" | "armchair" | "club" | "sofa";
type Files = Record<Seated, string>;
interface Rows {
  sets: Record<string, Files>;
  halls: Record<string, string>;
  cities: Record<string, string>;
}
const { sets, halls, cities } = data as Rows;

export const filesFor = (hall: string, city: string): Files | null => sets[halls[hall] ?? cities[city]] ?? null;

export interface Model {
  meshes: THREE.Mesh[];
  box: THREE.Box3;
  seat: number;
}

export const measured = (root: THREE.Object3D): Model => {
  root.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  const box = new THREE.Box3().setFromObject(root),
    centre = box.getCenter(new THREE.Vector3()),
    down = new THREE.Raycaster(new THREE.Vector3(centre.x, box.max.y + 1, centre.z), new THREE.Vector3(0, -1, 0)),
    [hit] = down.intersectObjects(meshes);
  if (!hit) throw new Error("no seat at the middle of the model");
  return { meshes, box, seat: hit.point.y };
};

export const stood = (
  { box, seat }: Model,
  { at: [x, y], turn, z, wide, deep }: Setting,
  row: { width: number; depth: number; seatHeight: number },
): THREE.Matrix4 => {
  const size = box.getSize(new THREE.Vector3()),
    centre = box.getCenter(new THREE.Vector3()),
    way = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn + Math.PI / 2),
    scale = new THREE.Vector3(
      (wide ?? row.width) / size.x,
      row.seatHeight / (seat - box.min.y),
      (deep ?? row.depth) / size.z,
    );
  return new THREE.Matrix4()
    .compose(new THREE.Vector3(x, z, -y), way, scale)
    .multiply(new THREE.Matrix4().makeTranslation(-centre.x, -box.min.y, -centre.z));
};

export const seating = (models: Partial<Record<Seated, Model>>) => {
  const puts = new Map<Model, THREE.Matrix4[]>();
  return {
    put: (as: string, setting: Setting, row: Parameters<typeof stood>[2]): boolean => {
      const model = models[as as Seated];
      if (!model) return false;
      const list = puts.get(model) ?? [];
      list.push(stood(model, setting, row));
      puts.set(model, list);
      return true;
    },
    meshes: (): THREE.InstancedMesh[] =>
      [...puts].flatMap(([model, list]) =>
        model.meshes.map((mesh) => {
          const many = new THREE.InstancedMesh(mesh.geometry, mesh.material, list.length);
          list.forEach((place, k) => many.setMatrixAt(k, place.clone().multiply(mesh.matrixWorld)));
          many.computeBoundingSphere();
          return many;
        }),
      ),
  };
};

export const coloured = (meshes: readonly THREE.Mesh[]): Set<THREE.Texture> =>
  new Set(
    meshes
      .flatMap(({ material }) => material)
      .flatMap((m) => (m instanceof THREE.MeshStandardMaterial ? [m.map, m.roughnessMap, m.metalnessMap, m.aoMap] : []))
      .filter((t) => t !== null),
  );
const loaded = new Map<string, Promise<Model>>();
const load = (file: string): Promise<Model> => {
  let found = loaded.get(file);
  if (!found) {
    found = Promise.all([
      import("three/addons/libs/meshopt_decoder.module.js"),
      import("three/addons/loaders/GLTFLoader.js"),
      import("./furnishing-loader.ts"),
    ]).then(async ([{ MeshoptDecoder }, { GLTFLoader }, { furnishing }]) => {
      const model = measured((await furnishing(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), file)).scene);
      coloured(model.meshes).forEach(lighter);
      return model;
    });
    loaded.set(file, found);
  }
  return found;
};

export const modelsOf = async (files: Files | null): Promise<Partial<Record<Seated, Model>>> => {
  const models: Partial<Record<Seated, Model>> = {};
  await Promise.all(
    Object.entries(files ?? {}).map(async ([kind, file]) => {
      try {
        models[kind as Seated] = await load(file);
      } catch (error) {
        console.warn("no seat model, ours stands in", file, String(error));
      }
    }),
  );
  return models;
};
