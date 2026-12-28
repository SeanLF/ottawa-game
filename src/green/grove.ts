import { family } from "../contracts/material-looks.ts";
import { named } from "../draw/blocks/named.ts";
import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelOf } from "../packed/binary";
import { AGAIN, packed } from "../packed/packed";
import { Bed, plain, range } from "./common";
import { type Detail, details, forms, table } from "./stand";

export const NEAR = [30, 32, 34],
  FAR = [96, 100, 104];
const reach = {
  near: { room: 400, into: null, out: NEAR, receive: true },
  middle: { room: 1500, into: NEAR, out: FAR, receive: true },
  light: { room: 6000, into: FAR, out: null, receive: false },
} as const;
export type Beds = Record<Detail | "shade", Bed[]>;

const hidden = (map: THREE.Texture | null, alphaTest: number) =>
  new THREE.MeshBasicMaterial({ map, alphaTest, side: THREE.DoubleSide, colorWrite: false, depthWrite: false });
const loader = new THREE.TextureLoader();
const foliage = async (name: string): Promise<THREE.Texture> =>
  Object.assign(await loader.loadAsync(`/trees/${name}.webp`), {
    flipY: false,
    anisotropy: 4,
    colorSpace: THREE.SRGBColorSpace,
  });
const shaped = (scene: THREE.Object3D, name: string): THREE.BufferGeometry => {
  const mesh = scene.getObjectByName(name) as THREE.Mesh,
    ink = mesh.geometry.getAttribute("_ink");
  if (ink) mesh.geometry.setAttribute("color", ink);
  return plain(mesh);
};
const seenIn = (scene: THREE.Scene, level: Detail, shapes: THREE.BufferGeometry[], maps: THREE.Texture[]): Bed => {
  const { room, into, out, receive } = reach[level],
    [leaf, wood] = [
      named(
        family("leaf", "grown"),
        new THREE.MeshLambertMaterial({ map: maps[0], side: THREE.DoubleSide, alphaTest: 0.42 }),
      ),
      named(family("wood", "grown"), new THREE.MeshLambertMaterial({ map: maps[1] })),
    ];
  leaf.defines = wood.defines = range(into, out);
  return new Bed(
    scene,
    room,
    [
      [shapes[0], leaf, null],
      [shapes[1], wood, null],
    ],
    "seen",
    receive,
  );
};
const shadeIn = (scene: THREE.Scene, shapes: THREE.BufferGeometry[], map: THREE.Texture): Bed =>
  new Bed(
    scene,
    600,
    [
      [shapes[0], hidden(map, 0.4), null],
      [shapes[1], hidden(null, 0), null],
    ],
    "shadow",
    false,
  );
export const stand = async (scene: THREE.Scene): Promise<Beds> => {
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    beds: Beds = { near: [], middle: [], light: [], shade: [] };
  const loaded = await Promise.all(
    forms.map((form) => {
      const { leaf, bark } = table.forms[form];
      return Promise.all([
        modelOf(gltf, `/trees/stand-${form}.glb`),
        foliage(`sprig-${leaf}`),
        foliage(`bunch-${leaf}`),
        packed(`trees-bark-${bark}-color`, true, AGAIN),
      ]);
    }),
  );
  for (const [n, [model, sprig, bunch, skin]] of loaded.entries())
    for (const variant of table.seeds.keys()) {
      const slot = n + variant * forms.length;
      for (const level of details) {
        const shapes = ["leaf", "wood"].map((part) => shaped(model.scene, `${variant}-${level}-${part}`)),
          map = table.levels[level].bunch ? bunch : sprig;
        beds[level][slot] = seenIn(scene, level, shapes, [map, skin]);
        if (level === "middle") beds.shade[slot] = shadeIn(scene, shapes, map);
      }
    }
  return beds;
};
