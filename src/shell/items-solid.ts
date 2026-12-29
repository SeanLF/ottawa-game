import * as THREE from "three";
import { modelled, shapeOf } from "../buildings/modelled.ts";
import { CLOTH, FLOOD, GLOW } from "../furniture/forms.ts";
import { trunkRadius } from "../green/kinds.ts";
import data from "./items.json" with { type: "json" };

const { collision, field } = data;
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

function* partsOf(object: THREE.Object3D): Generator<Part> {
  if (soft.test(object.name) || object.userData.stand) return;
  const high = object.userData.solidTrunk as number | undefined;
  if (high !== undefined) {
    yield post(object.matrixWorld, trunkRadius(high), high);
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

export function* solidOf(
  object: THREE.Object3D,
  ground: (x: number, y: number) => number | null = () => field.height,
  kind?: { source: string; height: number },
): ReturnType<typeof modelled> {
  object.updateWorldMatrix(true, true);
  const radius = kind?.source === "person" ? collision.person : kind?.source === "animal" ? collision.animal : null;
  const parts: Part[] = [];
  if (radius !== null && kind) parts.push(post(object.matrixWorld, radius, kind.height));
  else
    for (const part of partsOf(object)) {
      parts.push(part);
      yield;
    }
  return yield* modelled(shapeOf(parts), {
    rings: [],
    floors: [],
    ground,
    least: collision.least,
    fine: collision.fine,
    spans: true,
  });
}
