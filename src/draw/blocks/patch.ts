import { MeshBasicNodeMaterial } from "three/webgpu";
import { positionLocal } from "three/tsl";
import { lookOf, type Name } from "./looks.ts";
import { now } from "./now.ts";
import { type Ink, paint } from "./paint.ts";

export const patch = (name: Name, ink: Ink) => {
  const row = lookOf(name, "patch"),
    material = new MeshBasicNodeMaterial({
      polygonOffset: true,
      polygonOffsetFactor: -6,
      polygonOffsetUnits: -12,
    });
  material.positionNode = positionLocal.mul(now.snow.mul(0.15).add(1));
  paint(material, row, ink);
  return { material, renderOrder: row.order, frustumCulled: false };
};
