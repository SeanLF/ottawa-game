import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { type Box, GAP, HEAD, type SolidSource, WAIST } from "../../base/core/solid-registry.ts";
import { shapeOf } from "../../place/buildings/building-models/model-collision.ts";
import type { Round } from "../../place/nature/plants/trunks.ts";
import { CLOTH, FLOOD, GLOW } from "../../place/street/furniture/shape-primitives.ts";
import { SOLE, STEP } from "../../play/player/treads.ts";
import data from "./items.json" with { type: "json" };

const { collision } = data,
  UP = new THREE.Vector3(0, 0, 1),
  DOWN = new THREE.Vector3(0, 0, -1);
const soft = /(?:^|[_.\s-])(?:cloth|leaf|leaves|foliage|bulb|flame|glow)(?:$|[_.\s-])/i;
const softMaterial = (material: THREE.Material): boolean =>
  !material.visible ||
  soft.test(material.name) ||
  (material instanceof THREE.MeshPhysicalMaterial && material.transmission > 0);
type Part = Parameters<typeof shapeOf>[0][number];

const post = (matrix: THREE.Matrix4, radius: number, high: number): Part => {
  const geometry = new THREE.CylinderGeometry(radius, radius, high, 16).translate(0, high / 2, 0);
  return { matrix, position: geometry.getAttribute("position"), index: geometry.index?.array ?? [] };
};

const indicesOf = ({ geometry, material }: THREE.Mesh): number[] => {
  const {
      index,
      drawRange,
      groups,
      attributes: { position, dye },
    } = geometry,
    end = Math.min(index?.count ?? position.count, drawRange.start + drawRange.count),
    ranges = Array.isArray(material)
      ? groups.filter(
          ({ materialIndex }) => material[materialIndex ?? 0] && !softMaterial(material[materialIndex ?? 0]),
        )
      : softMaterial(material)
        ? []
        : [{ start: 0, count: end }],
    skips = (k: number): boolean => dye && [CLOTH, GLOW, FLOOD].includes(Math.floor((dye.getW(k) * 255) / 16 + 0.02)),
    indices: number[] = [];
  for (const { start, count } of ranges)
    for (let k = Math.max(start, drawRange.start); k + 2 < Math.min(end, start + count); k += 3) {
      const a = index?.getX(k) ?? k,
        b = index?.getX(k + 1) ?? k + 1,
        c = index?.getX(k + 2) ?? k + 2;
      if (!(skips(a) && skips(b) && skips(c))) indices.push(a, b, c);
    }
  return indices;
};

function* meshParts(mesh: THREE.Mesh): Generator<Part> {
  const index = indicesOf(mesh),
    position = mesh.geometry.getAttribute("position");
  if (mesh instanceof THREE.InstancedMesh) {
    const instance = new THREE.Matrix4();
    for (let k = 0; k < mesh.count; k += 1) {
      mesh.getMatrixAt(k, instance);
      yield { position, index, matrix: mesh.matrixWorld.clone().multiply(instance) };
    }
  } else yield { position, index, matrix: mesh.matrixWorld };
}

interface Stood {
  high: number;
  rounds: readonly Round[];
}
const trunkParts = (matrix: THREE.Matrix4, { high, rounds }: Stood): Part[] =>
  rounds.map(({ x, y, r }) => post(matrix.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0, -y)), r, high));

function* partsOf(object: THREE.Object3D): Generator<Part> {
  if (soft.test(object.name) || object.userData.stand) return;
  const trunk = object.userData.solidTrunk as Stood | undefined;
  if (trunk) {
    yield* trunkParts(object.matrixWorld, trunk);
    return;
  }
  if (object instanceof THREE.Mesh && object.geometry.hasAttribute("position")) yield* meshParts(object);
  if (object instanceof THREE.LOD) {
    const first = object.levels[0]?.object;
    if (first) yield* partsOf(first);
  } else {
    for (const child of object.children) if (child.visible) yield* partsOf(child);
  }
}

export interface Firm {
  solid: SolidSource;
  box: Box;
}
export const EMPTY: Firm = {
  box: [0, 0, 0, 0],
  solid: { top: () => -Infinity, under: () => Infinity, near: () => ({}), holds: () => false },
};
export type Plant = (geometry: THREE.BufferGeometry) => Promise<MeshBVH>;
export const planted = (): Plant => {
  if (typeof Worker === "undefined") return async (geometry) => new MeshBVH(geometry, { indirect: true });
  const nursery = import("three-mesh-bvh/worker").then(({ GenerateMeshBVHWorker }) => new GenerateMeshBVHWorker());
  return async (geometry) => (await nursery).generate(geometry, { indirect: true, transferBuffers: true });
};
export const firm = (tree: MeshBVH): Firm => {
  const { min, max } = new THREE.Box3().setFromBufferAttribute(
      tree.geometry.getAttribute("position") as THREE.BufferAttribute,
    ),
    ray = new THREE.Ray(),
    body = new THREE.Box3(),
    normal = new THREE.Vector3(),
    wall = {
      intersectsBounds: (box: THREE.Box3) => box.intersectsBox(body),
      intersectsTriangle: (face: THREE.Triangle) =>
        Math.abs(face.getNormal(normal).z) < Math.SQRT1_2 && body.intersectsTriangle(face),
    },
    hit = (x: number, y: number, z: number, way: THREE.Vector3): number | undefined => {
      ray.origin.set(x, y, z);
      ray.direction.copy(way);
      return tree.raycastFirst(ray, THREE.DoubleSide)?.point.z;
    };
  return {
    box: [min.x, min.y, max.x, max.y],
    solid: {
      top: (x, y, z) => {
        body.min.set(x - collision.half, y - collision.half, z + STEP.up + SOLE);
        body.max.set(x + collision.half, y + collision.half, z + HEAD);
        const roof = hit(x, y, z + HEAD, DOWN) ?? -Infinity;
        return tree.shapecast(wall) ? Math.max(roof, z + HEAD) : roof;
      },
      under: (x, y, z) => (hit(x, y, z + WAIST, UP) ?? Infinity) - HEAD - GAP,
      near: () => ({}),
      holds: () => false,
    },
  };
};

export function* shellOf(
  object: THREE.Object3D,
  kind?: { source: string; height: number },
): Generator<void, THREE.BufferGeometry | null> {
  object.updateWorldMatrix(true, true);
  const radius = kind?.source === "person" ? collision.person : kind?.source === "animal" ? collision.animal : null;
  const parts: Part[] = [];
  if (radius !== null && kind) parts.push(post(object.matrixWorld, radius, kind.height));
  else
    for (const part of partsOf(object)) {
      parts.push(part);
      yield;
    }
  const shape = shapeOf(parts);
  yield;
  return shape.length ? new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(shape, 3)) : null;
}
