import * as THREE from "three";
import type { Node } from "three/webgpu";
import type { MaterialLook } from "../../contracts/material-looks.ts";
import type { Look } from "../../contracts/surfaces.ts";
import { named } from "./material-names.ts";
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
  panel?: Placed;
}
export class Surface extends THREE.Material {
  fog = true;
  readonly parts: () => Parts;
  constructor(name: string | MaterialLook, parts: () => Parts, sides: THREE.Side = THREE.FrontSide) {
    super();
    if (typeof name === "string") this.name = name;
    else named(name.materialLook, this);
    this.parts = parts;
    this.side = sides;
  }
}
