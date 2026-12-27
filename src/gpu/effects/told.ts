import * as THREE from "three/webgpu";
import { uniform } from "three/tsl";
import type { Node } from "three/webgpu";

export type Told = Record<string, { value: unknown }>;
export type Effect = (told: Told) => THREE.NodeMaterial;
const held = <T>(told: Told, name: string): T => {
  if (!(name in told)) throw new Error(`the effect has no uniform ${name}`);
  return told[name].value as T;
};
export const number = (told: Told, name: string): Node<"float"> =>
  uniform(held<number>(told, name)).onRenderUpdate(() => held<number>(told, name)) as unknown as Node<"float">;
export const clear = (more: Partial<THREE.MeshBasicNodeMaterial> = {}): THREE.MeshBasicNodeMaterial =>
  Object.assign(new THREE.MeshBasicNodeMaterial(), { transparent: true, depthWrite: false, fog: false }, more);
