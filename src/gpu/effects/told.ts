import * as THREE from "three/webgpu";
import { texture, uniform } from "three/tsl";
import type { Node } from "three/webgpu";

export type Told = Record<string, { value: unknown }>;
export type Effect = (told: Told) => THREE.NodeMaterial;
const held = <T>(told: Told, name: string): T => {
  if (!(name in told)) throw new Error(`the effect has no uniform ${name}`);
  return told[name].value as T;
};
export const number = (told: Told, name: string): Node<"float"> =>
  uniform(held<number>(told, name)).onRenderUpdate(() => held<number>(told, name)) as unknown as Node<"float">;
export const triple = (told: Told, name: string): Node<"vec3"> =>
  uniform(held<THREE.Vector3>(told, name)).onRenderUpdate(() =>
    held<THREE.Vector3>(told, name),
  ) as unknown as Node<"vec3">;
export const picture = (told: Told, name: string, at: Node<"vec2">): Node<"vec4"> =>
  texture(held<THREE.Texture>(told, name), at) as unknown as Node<"vec4">;
export const clear = (more: Partial<THREE.MeshBasicNodeMaterial> = {}): THREE.MeshBasicNodeMaterial =>
  Object.assign(new THREE.MeshBasicNodeMaterial(), { transparent: true, depthWrite: false, fog: false }, more);
