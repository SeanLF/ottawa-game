import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { softParticles } from "three/addons/tsl/utils/SoftParticles.js";
import {
  attribute,
  cameraProjectionMatrix,
  float,
  Fn,
  instanceIndex,
  modelViewMatrix,
  positionPrevious,
  screenSize,
  step,
  uniformArray,
  varying,
  vec2,
  vec4,
} from "three/tsl";
import { lookOf, type Name } from "./looks.ts";
import { type Ink, paint } from "./paint.ts";

export interface Piece extends Ink {
  place: Node<"vec3">;
  size: Node<"float"> | Node<"vec2">;
  turn?: Node<"float">;
}
export const billboard = (name: Name, { place, size, turn = float(0), tint, shows = float(1) }: Piece) => {
  const row = lookOf(name, "billboard"),
    material = new THREE.SpriteNodeMaterial(),
    depth = modelViewMatrix.mul(vec4(place, 1)).z.negate().max(0.1),
    dot = depth.mul(2).div(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y)),
    asked = vec2(size as Node<"float">),
    held = asked.max(dot.mul(row.least)),
    thinned = asked.y.div(held.y.max(1e-6)).mul(1.6).add(0.12).min(1);
  material.positionNode = Fn(() => {
    positionPrevious.assign(place);
    return place;
  })();
  material.scaleNode = held.mul(step(0.004, shows));
  material.rotationNode = turn;
  paint(material, row, { tint, shows: shows.mul(thinned) });
  if (row.mask === "cloud")
    material.opacityNode = softParticles({
      opacity: material.opacityNode as Node<"float">,
      distance: varying(held.y.mul(0.3)),
    });
  return { material, renderOrder: row.order, frustumCulled: false };
};
export const pieces = (
  count: number,
  more: Record<string, THREE.BufferAttribute | THREE.InterleavedBufferAttribute> = {},
): THREE.InstancedBufferGeometry => {
  const sheet = new THREE.PlaneGeometry(1, 1),
    all = new THREE.InstancedBufferGeometry();
  all.index = sheet.index;
  all.setAttribute("position", sheet.attributes.position).setAttribute("uv", sheet.attributes.uv);
  for (const [name, attribute] of Object.entries(more)) all.setAttribute(name, attribute);
  all.instanceCount = count;
  return all;
};
export const each = (values: ArrayLike<number>, size: number): THREE.InstancedBufferAttribute =>
  new THREE.InstancedBufferAttribute(Float32Array.from(values), size);
export const flock = (most: number, drawn: (spot: Node<"vec4">) => ReturnType<typeof billboard>) => {
  const at = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage),
    geometry = pieces(0, { spot: at }),
    mesh = new THREE.Mesh(geometry);
  Object.assign(mesh, drawn(attribute<"vec4">("spot", "vec4")), { visible: false });
  let count = 0;
  return {
    mesh,
    get count() {
      return count;
    },
    begin: (): void => {
      count = 0;
    },
    put: (x: number, y: number, z: number, w = 0): void => {
      if (count >= most) return;
      at.setXYZW(count, x, y, z, w);
      count += 1;
    },
    end: (): void => {
      geometry.instanceCount = count;
      mesh.visible = count > 0;
      if (count) at.needsUpdate = true;
    },
  };
};
export const sources = (most: number, many: number) => {
  const rows = Array.from({ length: most }, () => new THREE.Vector4());
  return { rows, at: uniformArray(rows, "vec4").element(instanceIndex.div(many)) as unknown as Node<"vec4"> };
};
export const pinned = (mesh: THREE.InstancedMesh): (() => void) => {
  const held = new THREE.InstancedInterleavedBuffer(mesh.instanceMatrix.array as Float32Array, 16);
  held.setUsage(THREE.DynamicDrawUsage);
  for (const [name, from] of [
    ["right", 0],
    ["ahead", 8],
    ["seat", 12],
  ] as const)
    mesh.geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(held, 3, from));
  return () => {
    held.needsUpdate = true;
  };
};
