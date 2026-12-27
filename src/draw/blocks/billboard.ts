import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import {
  cameraProjectionMatrix,
  float,
  Fn,
  modelViewMatrix,
  positionPrevious,
  screenSize,
  step,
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
