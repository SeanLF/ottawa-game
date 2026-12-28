import * as THREE from "three";
import type { Node } from "three/webgpu";
import type { MaterialLook } from "../../contracts/material-looks.ts";
import looks from "./surfaces.json" with { type: "json" };

export type Look = keyof typeof looks;
export interface Row {
  rough: number;
  metal?: number;
  coat?: number;
  worn?: boolean;
  scan?: string;
}
export const rowOf = (look: Look): Row => looks[look];
export interface Placed {
  at: Node<"vec3">;
  up: Node<"vec3">;
}
export interface Parts {
  look: Look;
  tone?: Node<"vec3">;
  pixel?: Node<"vec3">;
  normal?: Node<"vec3">;
  unlit?: boolean;
  rough?: Node<"float">;
  metal?: Node<"float">;
  shine?: Node<"float">;
  glow?: Node<"vec3">;
  hole?: Node<"float">;
  depth?: Node<"float">;
  shape?: () => Placed;
}
export class Surface extends THREE.Material {
  fog = true;
  readonly parts: () => Parts;
  constructor(name: string | MaterialLook, parts: () => Parts, sides: THREE.Side = THREE.FrontSide) {
    super();
    this.name = typeof name === "string" ? name : name.materialLook;
    if (typeof name !== "string") Object.assign(this.userData, name);
    this.parts = parts;
    this.side = sides;
  }
}
