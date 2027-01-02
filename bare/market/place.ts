import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as THREE from "three/webgpu";
import type { Pattern } from "../../src/base/contracts/paving.ts";
import { CELL, me, opaque } from "../../src/base/core/runtime-globals.ts";
import { skins as before } from "../../src/place/buildings/nordic/facade-materials.ts";
import { nordic } from "../../src/place/buildings/nordic/index.ts";
import type { Skin } from "../../src/place/buildings/nordic/mesh-buffers.ts";
import type { Block } from "../../src/place/ground/city-blocks/block.ts";
import { paving } from "../../src/place/ground/paving/index.ts";
import { houseSkins, pavingSkin, pieceSkin, stallSkin, type World } from "../../src/place/rendering/city-materials.ts";
import { groundSkin } from "../../src/place/rendering/ground.ts";
import { thingSkin } from "../../src/place/rendering/prop-material.ts";
import { furniture } from "../../src/place/street/furniture/index.ts";
import rows from "../../src/place/street/props/prop-rows.json" with { type: "json" };
import type { Row } from "../../src/place/street/props/prop-rows.ts";
import { isStall } from "../../src/place/street/street-life/market.ts";
import type { Area, More } from "../area.ts";
import type { Piece } from "../plain.ts";
import { fieldOf } from "./field.ts";

export interface Town extends More {
  houses: ReturnType<typeof nordic>;
  paved: ReturnType<typeof paving>;
}
export const town = (scene: THREE.Scene, blocks: Map<string, Block>): Town => {
  const houses = nordic(scene, (i, j) => blocks.get(`${i},${j}`)),
    paved = paving(scene, blocks),
    group = () => scene.children.find((o) => o.name === "paving"),
    wanted = new Set<string>();
  let same = 0,
    last = -1;
  return {
    houses,
    paved,
    marks: async (i, j, marks) => {
      if (houses.covers(i, j)) wanted.add(`${i},${j}`);
      return houses.marksFor(i, j, marks);
    },
    step: () => {
      houses.show(me.x, me.y, 0);
      paved.show();
      const now =
        group()?.children.reduce((sum, o) => sum + (o as THREE.Mesh).geometry.getAttribute("position").count, 0) ?? 0;
      same = now === last ? same + 1 : 0;
      last = now;
    },
    lacks: () => [
      ...(scene.children.filter((o) => o.name === "nordic" && o.children.length).length < wanted.size
        ? ["nordic houses"]
        : []),
      ...(last <= 0 || same < 60 ? ["paving"] : []),
    ],
  };
};

export const landOf = (blocks: ReadonlyMap<string, Block>): World["land"] => {
  const { data, side, x, y, wide } = fieldOf([...blocks.values()], CELL),
    map = new THREE.DataTexture(Float32Array.from(data), side, side, THREE.RedFormat, THREE.FloatType);
  Object.assign(map, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
  return { map, x, z: -(y + wide), wide };
};

const CLEAR = new Set<string>(["glass", "lit", "shop", "glow"]);
export const settle = async (
  scene: THREE.Scene,
  stand: Area,
  pieces: readonly Piece[],
  world: World,
): Promise<void> => {
  const coats = houseSkins(world),
    named = new Map(Object.entries(before).map(([skin, m]) => [m as THREE.Material, coats[skin as Skin]]));
  for (const o of [...stand.scene.children].filter((c) => c.name === "nordic")) {
    o.traverse((p) => {
      if (p instanceof THREE.Mesh) {
        p.material = named.get(p.material as THREE.Material) ?? p.material;
        p.castShadow = !CLEAR.has(Object.entries(coats).find(([, m]) => m === p.material)?.[0] ?? "");
      }
    });
    scene.add(o);
  }
  for (const o of stand.scene.children.filter((c) => c.name === "paving")) {
    for (const p of o.children)
      if (p instanceof THREE.Mesh) {
        p.material = pavingSkin(world, p.name.replace("paving ", "") as Pattern);
        p.receiveShadow = true;
      }
    scene.add(o);
  }
  const grounds = new Map<string, THREE.Material>(),
    groups = new Map<string, { key: string; material: THREE.Material; cast: boolean; list: THREE.BufferGeometry[] }>();
  for (const [key, b] of stand.blocks) {
    const [drive, pave] = await Promise.all([
      opaque(b.pictures.drive, false, { flip: false }),
      b.pictures.pave ? opaque(b.pictures.pave, false, { flip: false }) : null,
    ]);
    grounds.set(key, groundSkin(world, { air: b.air.value, drive, pave, kerb: b.kerb }));
  }
  for (const { key, look, geometry, matrix, block } of pieces) {
    const photo = key === "ground" || key === "roofAir2",
      material =
        key === "ground" ? grounds.get(block) : pieceSkin(world, key, photo ? 0x77736b : look.colour, look.rough);
    if (!material) continue;
    if (key === "roofAir2")
      geometry.setAttribute(
        "color",
        new THREE.BufferAttribute(new Float32Array(geometry.getAttribute("position").count * 3).fill(1), 3),
      );
    if (!geometry.getAttribute("normal")) {
      const own = geometry.toNonIndexed();
      own.computeVertexNormals();
      geometry.copy(own);
    }
    const own = geometry.clone().applyMatrix4(matrix),
      shape = [
        ...Object.entries(own.attributes)
          .map(([name, a]) => `${name} ${a.itemSize} ${a.normalized} ${a.array.constructor.name}`)
          .sort(),
        own.index ? "index" : "",
      ].join(),
      mine = `${material.uuid} ${look.cast ?? false} ${shape}`;
    own.morphAttributes = {};
    const group = groups.get(mine) ?? { key, material, cast: look.cast ?? false, list: [] };
    group.list.push(own);
    groups.set(mine, group);
  }
  for (const { key, material, cast, list } of groups.values()) {
    const m = new THREE.Mesh(list.length > 1 ? mergeGeometries(list) : list[0], material);
    Object.assign(m, { name: key, castShadow: cast, receiveShadow: true });
    scene.add(m);
  }
};
export const stalls = async (height: Area["height"], world: World): Promise<THREE.Mesh[]> => {
  const skin = stallSkin(world),
    loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    mine = (rows as Row[]).filter(isStall),
    kinds = [...new Set(mine.map((r) => r.model))],
    shapes = new Map(
      await Promise.all(
        kinds.map(async (model) => {
          const { scene: made } = await loader.loadAsync(`/models/kit/placed-${model}-near.glb`);
          made.updateMatrixWorld(true);
          return [model, plainOf(made.getObjectByProperty("isMesh", true) as THREE.Mesh)] as const;
        }),
      ),
    );
  return kinds.map((kind) => {
    const all = mine.filter((r) => r.model === kind),
      m = new THREE.InstancedMesh(shapes.get(kind), skin, all.length),
      at = new THREE.Object3D();
    all.forEach(({ x, y, turn }, k) => {
      at.position.set(x, height(x, y), -y);
      at.rotation.y = turn;
      at.updateMatrix();
      m.setMatrixAt(k, at.matrix);
    });
    m.castShadow = m.receiveShadow = true;
    return m;
  });
};
const plainOf = ({ geometry: from, matrixWorld }: THREE.Mesh): THREE.BufferGeometry => {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [
    ["position", 3],
    ["normal", 3],
    ["color", 4],
  ] as const) {
    const a = from.getAttribute(name),
      own = new Float32Array(a.count * size);
    for (let k = 0; k < a.count; k += 1) for (let q = 0; q < size; q += 1) own[k * size + q] = a.getComponent(k, q);
    g.setAttribute(name, new THREE.BufferAttribute(own, size));
  }
  return g.setIndex(from.index).applyMatrix4(matrixWorld);
};
export const things = async (scene: THREE.Scene, stand: Area, world: World): Promise<string[]> => {
  const shelf = new THREE.Scene(),
    made = await furniture(shelf, stand.blocks, stand.height),
    skin = thingSkin(world),
    names: string[] = [];
  made.step();
  for (const o of [...shelf.children]) {
    if (
      !(o instanceof THREE.InstancedMesh) ||
      !o.count ||
      (o.material as THREE.Material).type === "ShaderMaterial" ||
      !o.geometry.getAttribute("dye")
    )
      continue;
    const m = new THREE.InstancedMesh(o.geometry, skin, o.count);
    m.instanceMatrix = new THREE.InstancedBufferAttribute(
      (o.instanceMatrix.array as Float32Array).slice(0, o.count * 16),
      16,
    );
    Object.assign(m, { castShadow: true, receiveShadow: true, name: o.name, frustumCulled: false });
    names.push(`${o.name} ${o.count}`);
    scene.add(m);
  }
  return names;
};
