import { MeshBasicNodeMaterial } from "three/webgpu";
import { lookOf, type Name } from "./looks.ts";
import { type Ink, paint } from "./paint.ts";

export const patchOf = (name: Name, ink: Ink) => {
  const row = lookOf(name, "patch"),
    material = new MeshBasicNodeMaterial({
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -12,
    });
  paint(material, row, ink);
  return { material, renderOrder: row.order, frustumCulled: false };
};
