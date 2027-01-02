import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelOf } from "../../../base/asset-loading/binary.ts";
import { cards } from "../../../base/asset-loading/cards.ts";
import { AGAIN, packed } from "../../../base/asset-loading/ktx2-loader.ts";
import { family } from "../../../base/contracts/material-looks.ts";
import { named } from "../../../base/drawing/shader-nodes/material-names.ts";
import { phone } from "../../../base/quality/settings.ts";
import { foliage } from "./leaf-textures.ts";
import rules from "./leaf-thinning.json" with { type: "json" };
import { firstCards, sparser } from "./leaf-thinning.ts";
import { Bed, plain, range } from "./plant-beds.ts";
import { details, type Form, forms, lookOf, table } from "./tree-forms.ts";
import { KINDS, type Kind } from "./tree-kinds.ts";
import { firstStem } from "./trunks.ts";

export const NEAR = [30, 32, 34],
  FAR = [96, 100, 104],
  THIN = phone ? rules.from : null;
const reach = {
  near: { room: 400, into: null, out: NEAR, receive: true },
  middle: { room: 1500, into: NEAR, out: FAR, receive: true },
  light: { room: 6000, into: FAR, out: THIN, receive: false },
  sparse: { room: 6000, into: THIN, out: null, receive: false },
} as const;
export type Beds = Record<keyof typeof reach | "shade", Bed[]>;

const hidden = (map: THREE.Texture | null, alphaTest: number) =>
  new THREE.MeshBasicMaterial({ map, alphaTest, side: THREE.DoubleSide, colorWrite: false, depthWrite: false });
const shaped = (scene: THREE.Object3D, name: string): THREE.BufferGeometry => {
  const mesh = scene.getObjectByName(name) as THREE.Mesh,
    ink = mesh.geometry.getAttribute("_ink");
  if (ink) mesh.geometry.setAttribute("color", ink);
  return plain(mesh);
};
const seenIn = (
  scene: THREE.Scene,
  level: keyof typeof reach,
  shapes: THREE.BufferGeometry[],
  maps: THREE.Texture[],
  form: Form,
): Bed => {
  const { room, into, out, receive } = reach[level],
    [leaf, wood] = [
      named(
        family("leaf", lookOf(form)),
        new THREE.MeshLambertMaterial({ map: maps[0], side: THREE.DoubleSide, alphaTest: cards.cuts.seen }),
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
      [shapes[0], hidden(map, cards.cuts.shadow), null],
      [shapes[1], hidden(null, 0), null],
    ],
    "shadow",
    false,
  );
const partsOf = async (gltf: GLTFLoader, form: Form) => {
  const { leaf, bark } = table.forms[form];
  return Promise.all([
    modelOf(gltf, `/trees/stand-${form}.glb`),
    foliage(`sprig-${leaf}`),
    foliage(`bunch-${leaf}`),
    packed(`trees-bark-${bark}-color`, true, AGAIN),
  ]);
};
const levelsOf = (
  scene: THREE.Scene,
  [model, sprig, bunch, skin]: Awaited<ReturnType<typeof partsOf>>,
  variant: number,
  form: Form,
): Partial<Record<keyof Beds, Bed>> => {
  const made: Partial<Record<keyof Beds, Bed>> = {};
  for (const level of details) {
    const shapes = ["leaf", "wood"].map((part) => shaped(model.scene, `${variant}-${level}-${part}`)),
      map = table.levels[level].bunch ? bunch : sprig;
    made[level] = seenIn(scene, level, shapes, [map, skin], form);
    if (level === "middle")
      made.shade = shadeIn(scene, [firstCards(shapes[0], table.forms[form].shade), shapes[1]], map);
    if (level === "light" && THIN)
      made.sparse = seenIn(scene, "sparse", [sparser(shapes[0], rules.one, rules.wider), shapes[1]], [map, skin], form);
  }
  return made;
};
export const stand = async (scene: THREE.Scene): Promise<Beds> => {
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    beds: Beds = { near: [], middle: [], light: [], sparse: [], shade: [] },
    loaded = await Promise.all(forms.map((form) => partsOf(gltf, form)));
  for (const [n, parts] of loaded.entries())
    for (const variant of table.variants)
      for (const [level, bed] of Object.entries(levelsOf(scene, parts, variant, forms[n])))
        beds[level as keyof Beds][n + variant * forms.length] = bed;
  return beds;
};

const withRow = (g: THREE.BufferGeometry, high: number, wide: number, slot: number): THREE.BufferGeometry => {
  const n = g.getAttribute("position").count,
    tree = new Float32Array(n * 4),
    kind = new Float32Array(n * 4),
    t = [0, 0, 0, high],
    k = [wide, 0, slot * 2, 0];
  for (let i = 0; i < n; i += 1) {
    tree.set(t, i * 4);
    kind.set(k, i * 4);
  }
  g.setAttribute("tree", new THREE.BufferAttribute(tree, 4));
  g.setAttribute("kind", new THREE.BufferAttribute(kind, 4));
  return g;
};
export const treeOf = async (kind: Kind, high: number, wide: number): Promise<THREE.Group> => {
  const form = (table.kinds as Record<Kind, Form>)[kind],
    { leaf, bark } = table.forms[form];
  const [model, leafMap, woodMap] = await Promise.all([
    modelOf(new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), `/trees/stand-${form}.glb`),
    foliage(`sprig-${leaf}`),
    packed(`trees-bark-${bark}-color`, true, AGAIN),
  ]);
  const [leaves, wood] = ["leaf", "wood"].map((part) => shaped(model.scene, `0-near-${part}`)),
    leafMaterial = named(
      family("leaf", lookOf(form)),
      new THREE.MeshLambertMaterial({ map: leafMap, side: THREE.DoubleSide, alphaTest: cards.cuts.seen }),
    ),
    woodMaterial = named(family("wood", "grown"), new THREE.MeshLambertMaterial({ map: woodMap }));
  leafMaterial.defines = woodMaterial.defines = range(null, null);
  const slot = KINDS.indexOf(kind),
    group = new THREE.Group();
  group.userData.solidTrunk = { high, rounds: firstStem(kind, high, wide) };
  group.add(
    new THREE.Mesh(withRow(leaves, high, wide, slot), leafMaterial),
    new THREE.Mesh(withRow(wood, high, wide, slot), woodMaterial),
  );
  return group;
};
