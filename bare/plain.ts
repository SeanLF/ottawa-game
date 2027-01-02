import * as THREE from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { attribute, cross, dFdx, dFdy, normalize, positionView, vec3 } from "three/tsl";
import { InstancedMesh, MeshStandardNodeMaterial } from "three/webgpu";
import { modelOf } from "../src/base/asset-loading/binary.ts";
import { AGAIN, packed } from "../src/base/asset-loading/ktx2-loader.ts";
import { CELL } from "../src/base/core/runtime-globals.ts";
import type { Block } from "../src/place/ground/city-blocks/block.ts";
import { plain } from "../src/place/nature/plants/plant-beds.ts";
import { BARK, KINDS, type Kind, type Shape } from "../src/place/nature/plants/tree-kinds.ts";
import { type Lists, lifted, shown, twoSided, wallTint } from "./shape.ts";

export type Mode = "gl" | "gpu" | "clusters";
interface Look {
  colour: number;
  rough: number;
  up?: number;
  cast?: boolean;
  metal?: number;
}
const LOOKS: Record<string, Look> = {
  wall: { colour: 0xffffff, rough: 0.8, cast: true },
  roofAir2: { colour: 0xffffff, rough: 0.95, cast: true },
  ground: { colour: 0xffffff, rough: 0.95 },
  masonry: { colour: 0xa8a294, rough: 0.9, cast: true },
  shore: { colour: 0xa8a294, rough: 0.9, cast: true },
  water: { colour: 0x274a4c, rough: 0.12 },
  lane: { colour: 0x6b6a68, rough: 0.9, up: 0.03 },
  mark: { colour: 0xc9c8c2, rough: 0.75, up: 0.05 },
  line: { colour: 0xc9c8c2, rough: 0.8, up: 0.05 },
  beam: { colour: 0x8a857c, rough: 0.75, cast: true },
  housewall: { colour: 0xffffff, rough: 0.85, cast: true },
  houseglass: { colour: 0x2c3a42, rough: 0.15 },
};
const GLASS: Look = { colour: 0x2c3a42, rough: 0.15 },
  PHOTO = new Set(["ground", "roofAir2"]),
  RAISED = new Set(["wall", "roofAir2", "beam"]),
  HIDDEN = new Set(["pitched"]),
  ROW = 8,
  LEAF = 0x9aa889,
  GROWN = 1.3,
  SUNK = 0.06;
export interface Piece {
  key: string;
  look: Look;
  geometry: THREE.BufferGeometry;
  matrix: THREE.Matrix4;
  block: string;
}

const listOf = (g: THREE.BufferGeometry, name: string, from: number, count: number): Float32Array | undefined => {
  const a = g.getAttribute(name);
  if (!a) return undefined;
  const out = new Float32Array(count * a.itemSize);
  for (let k = 0; k < count; k += 1)
    for (let c = 0; c < a.itemSize; c += 1) out[k * a.itemSize + c] = a.getComponent(from + k, c);
  return out;
};
const seen = (o: THREE.Object3D): boolean => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
  return true;
};
const lookOf = (m: THREE.Material): Look | null => {
  const key = m.customProgramCacheKey();
  if (LOOKS[key]) return LOOKS[key];
  if (HIDDEN.has(key) || !(m instanceof THREE.MeshStandardMaterial)) return null;
  return m.transparent || /glass/.test(`${key} ${m.name}`)
    ? GLASS
    : { colour: m.color.getHex(), rough: m.roughness, metal: m.metalness, cast: true };
};

export const piecesOf = (
  scene: THREE.Scene,
  models: ReadonlySet<THREE.Object3D>,
): { pieces: Piece[]; left: Record<string, number>; kept: Set<THREE.Object3D> } => {
  const pieces: Piece[] = [],
    left: Record<string, number> = {},
    kept = new Set<THREE.Object3D>();
  const add = (o: THREE.Mesh, start: number, corners: number, first: number, count: number): void => {
    const m = o.material as THREE.Material,
      key = m.customProgramCacheKey(),
      g = o.geometry,
      look = lookOf(m);
    if (!look) {
      left[key] = (left[key] ?? 0) + count / 3;
      return;
    }
    kept.add(o);
    const get = (name: string, when: boolean) => (when ? listOf(g, name, start, corners) : undefined),
      raised = RAISED.has(key);
    const lists: Lists = {
        position: listOf(g, "position", start, corners)!,
        how: get("how", raised),
        who: get("who", raised),
        tell: get("tell", key === "shore"),
        rest: get("rest", key === "water"),
      },
      at = lifted(lists),
      index: number[] = [];
    if (look.up) for (let k = 1; k < at.length; k += 3) at[k] += look.up;
    for (let k = first; k < first + count; k += 3) {
      const t = [0, 1, 2].map((c) => (g.index ? g.index.getX(k + c) : k + c) - start);
      if (t.every((v) => shown(lists, v))) index.push(...t);
    }
    if (!index.length) return;
    const own = new THREE.BufferGeometry(),
      normal = get("normal", true),
      colour = get("color", true),
      wide = colour ? g.getAttribute("color").itemSize : 0;
    own.setAttribute("position", new THREE.BufferAttribute(at, 3));
    if (normal) own.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
    own.setIndex(new THREE.BufferAttribute(Uint32Array.from(index), 1));
    own.computeBoundingBox();
    const mid = own.boundingBox!.getCenter(new THREE.Vector3()).applyMatrix4(o.matrixWorld),
      i = Math.floor(mid.x / CELL),
      j = Math.floor(-mid.z / CELL);
    if (PHOTO.has(key)) {
      const uv = new Float32Array(corners * 2);
      for (let k = 0; k < corners; k += 1) {
        uv[k * 2] = at[k * 3] / CELL - i;
        uv[k * 2 + 1] = -at[k * 3 + 2] / CELL - j;
      }
      own.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    } else {
      const tint = new Float32Array(corners * 3).fill(1);
      if (key === "wall")
        for (let k = 0; k < corners; k += 1) tint.set(wallTint(lists.who![k * 4], lists.who![k * 4 + 3]), k * 3);
      else if (colour) for (let k = 0; k < corners; k += 1) tint.set(colour.subarray(k * wide, k * wide + 3), k * 3);
      own.setAttribute("color", new THREE.BufferAttribute(tint, 3));
    }
    pieces.push({
      key: LOOKS[key] ? key : `model ${m.name || key}`,
      look,
      geometry: own,
      matrix: o.matrixWorld.clone(),
      block: `${i},${j}`,
    });
  };
  scene.traverse((o) => {
    if (
      !(o instanceof THREE.Mesh) ||
      o instanceof THREE.InstancedMesh ||
      Array.isArray(o.material) ||
      !seen(o) ||
      o.name === "plant"
    )
      return;
    if (o instanceof THREE.BatchedMesh) {
      const all = (o as unknown as { _instanceInfo: { visible: boolean; active: boolean; geometryIndex: number }[] })
        ._instanceInfo;
      for (const one of all)
        if (one.active && one.visible) {
          const r = o.getGeometryRangeAt(one.geometryIndex)!;
          add(o, r.vertexStart, r.vertexCount, r.indexStart, r.indexCount);
        }
      return;
    }
    let top: THREE.Object3D = o;
    while (top.parent && top.parent !== scene) top = top.parent;
    const key = o.material.customProgramCacheKey(),
      corners = o.geometry.getAttribute("position")?.count ?? 0;
    if (!LOOKS[key] && !models.has(top)) {
      left[key.slice(0, 40)] = (left[key.slice(0, 40)] ?? 0) + (o.geometry.index?.count ?? corners) / 3;
      return;
    }
    if (corners) add(o, 0, corners, 0, o.geometry.index?.count ?? corners);
  });
  return { pieces, left, kept };
};

interface Skin {
  colour: THREE.ColorRepresentation;
  rough: number;
  metal?: number;
  map?: THREE.Texture | null;
  cut?: number;
  flat?: boolean;
  tinted?: boolean;
}
export const dresser = (mode: Mode) => {
  const made = new Map<string, THREE.Material>(),
    clusters = mode === "clusters";
  const skin = (
    key: string,
    { colour, rough, metal = 0, map = null, cut = 0, flat = false, tinted = false }: Skin,
  ): THREE.Material => {
    const name = `${key} ${flat} ${tinted}`,
      had = made.get(name);
    if (had) return had;
    const look = {
      color: colour,
      roughness: rough,
      metalness: metal,
      map,
      alphaTest: cut,
      side: clusters ? THREE.FrontSide : THREE.DoubleSide,
    };
    if (mode === "gl") {
      const m = new THREE.MeshStandardMaterial({ ...look, vertexColors: tinted, flatShading: flat });
      made.set(name, m);
      return m;
    }
    const m = new MeshStandardNodeMaterial(look),
      { r, g, b } = m.color;
    if (tinted) m.colorNode = attribute<"vec3">("tint", "vec3").mul(vec3(r, g, b));
    if (flat) m.normalNode = normalize(cross(dFdx(positionView), dFdy(positionView)));
    m.name = name;
    made.set(name, m);
    return m;
  };
  const fit = (g: THREE.BufferGeometry, bothSides = false): THREE.BufferGeometry => {
    if (mode !== "gl" && g.getAttribute("color")) {
      g.setAttribute("tint", g.getAttribute("color"));
      g.deleteAttribute("color");
    }
    if (mode !== "gl" && !g.getAttribute("normal")) g.computeVertexNormals();
    if (clusters && bothSides) {
      const corners = g.getAttribute("position").count;
      g.setIndex(new THREE.BufferAttribute(twoSided(Uint32Array.from(g.index!.array), corners), 1));
      for (const [name, a] of Object.entries(g.attributes)) {
        const own = Float32Array.from(a.array),
          twice = new Float32Array(own.length * 2);
        twice.set(own);
        twice.set(name === "normal" ? own.map((v) => -v) : own, own.length);
        g.setAttribute(name, new THREE.BufferAttribute(twice, a.itemSize));
      }
    }
    return g;
  };
  return { skin, fit };
};

export const dressed = (
  pieces: readonly Piece[],
  blocks: ReadonlyMap<string, Block>,
  { skin, fit }: ReturnType<typeof dresser>,
): THREE.Mesh[] =>
  pieces.flatMap(({ key, look, geometry, matrix, block }) => {
    const photo = PHOTO.has(key),
      map = photo ? blocks.get(block)?.air.value : null,
      flat = !geometry.getAttribute("normal");
    if (photo && !map) return [];
    const m = new THREE.Mesh(
      fit(geometry),
      skin(photo ? `photo ${block}` : key, {
        colour: look.colour,
        rough: look.rough,
        metal: look.metal,
        map,
        flat,
        tinted: !photo,
      }),
    );
    m.name = key;
    m.applyMatrix4(matrix);
    m.matrixAutoUpdate = false;
    m.castShadow = look.cast ?? false;
    m.receiveShadow = true;
    return [m];
  });

export const woods = async (
  blocks: Iterable<Block>,
  mode: Mode,
  { skin, fit }: ReturnType<typeof dresser>,
  close: (x: number, y: number) => boolean = () => false,
): Promise<THREE.Mesh[]> => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    sizes = (await (await fetch("/trees/shapes.json")).json()) as Record<Kind, Shape>;
  const models = await Promise.all(
    KINDS.map(async (kind) => {
      const [{ scene }, clump, bark, leaf] = await Promise.all([
        modelOf(loader, `/trees/${kind}.glb`),
        packed(`trees-${kind}-clump`, true, AGAIN),
        packed(`trees-bark-${BARK[kind]}-color`, true, AGAIN),
        packed(`trees-${kind}-leaf`, true, AGAIN),
      ]);
      const part = (name: string) => {
        const g = plain(scene.getObjectByName(name) as THREE.Mesh).clone();
        g.deleteAttribute("color");
        g.setIndex(new THREE.BufferAttribute(Uint32Array.from(g.index!.array), 1));
        for (const [n, a] of Object.entries(g.attributes))
          g.setAttribute(n, new THREE.BufferAttribute(listOf(g, n, 0, a.count)!, a.itemSize));
        return fit(g, name === "middle");
      };
      const wood = skin(`bark ${kind}`, { colour: 0xcccccc, rough: 0.95, map: bark });
      return {
        far: [
          [part("middle"), skin(`leaf ${kind}`, { colour: LEAF, rough: 0.9, map: clump, cut: 0.42 })],
          [part("thick"), wood],
        ],
        near: [
          [part("near"), skin(`leaf ${kind} near`, { colour: LEAF, rough: 0.9, map: leaf, cut: 0.42 })],
          [part("bark"), wood],
        ],
      } as const;
    }),
  );
  const out: THREE.Mesh[] = [],
    up = new THREE.Vector3(0, 1, 0),
    turn = new THREE.Quaternion(),
    at = new THREE.Matrix4(),
    Many = mode === "gl" ? THREE.InstancedMesh : InstancedMesh;
  for (const {
    grove: { rows, type, count },
    i,
    j,
  } of blocks)
    for (const [n, kind] of KINDS.entries())
      for (const level of ["near", "far"] as const) {
        const mine = Array.from({ length: count }, (_, k) => k).filter(
          (k) =>
            type[k] === n &&
            close(rows[k * ROW], rows[k * ROW + 1]) === (level === "near") &&
            Math.floor(rows[k * ROW + 6]) % 2 === 0,
        );
        if (!mine.length) continue;
        for (const [geometry, material] of models[n][level]) {
          const m = new Many(geometry, material, mine.length) as THREE.InstancedMesh;
          mine.forEach((k, slot) => {
            const [x, y, z, high, broad, way] = rows.subarray(k * ROW),
              wide = Math.min(high * GROWN, Math.max(high / GROWN, broad / sizes[kind].wide));
            m.setMatrixAt(
              slot,
              at.compose(
                new THREE.Vector3(x, z - SUNK, -y),
                turn.setFromAxisAngle(up, -way),
                new THREE.Vector3(wide, high, wide),
              ),
            );
          });
          m.name = `tree ${kind} ${i},${j}`;
          m.castShadow = m.receiveShadow = true;
          m.computeBoundingSphere();
          out.push(m);
        }
      }
  return out;
};
