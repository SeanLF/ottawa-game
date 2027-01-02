import type { Material } from "three";

export const twin = <M extends Material>(material: M): M => Object.create(material) as M;
