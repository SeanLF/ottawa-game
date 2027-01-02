import { MeshBasicNodeMaterial } from "three/webgpu";
import { type Ink, paint } from "./ink-blending.ts";
import { lookOf, type Name } from "./material-looks.ts";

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
