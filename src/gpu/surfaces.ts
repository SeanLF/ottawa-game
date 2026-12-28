import type * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { float, varying } from "three/tsl";
import { rowOf, type Surface } from "../draw/blocks/surface.ts";
import { Glazing, Paint, Stuff } from "./light";
import { placed } from "./shapes";
import { painted, stoneSkin, type World } from "./skins";

type V3 = Node<"vec3">;
type F = Node<"float">;
export const surfaced = (world: World, { parts, name, side }: Surface): { made: THREE.NodeMaterial; hole?: F } => {
  const { look, tone, pixel, rough, shine, glow, hole, depth, shape } = parts(),
    row = rowOf(look),
    base = pixel ?? (varying(tone) as unknown as V3),
    fresh = (): THREE.MeshStandardNodeMaterial => {
      if (row.scan) return stoneSkin(world, row.scan, base, row.rough) as THREE.MeshStandardNodeMaterial;
      if (row.worn) return painted(world, base, row.rough);
      const Coated = look === "coachwork" ? Paint : Glazing;
      const m = row.coat ? new Coated({ clearcoat: row.coat, clearcoatRoughness: 0.06 }) : new Stuff();
      m.colorNode = base;
      m.roughnessNode = float(row.rough);
      m.metalnessNode = float(row.metal ?? 0);
      return m;
    },
    made = fresh();
  if (rough) made.roughnessNode = rough;
  if (shine && "clearcoatNode" in made) made.clearcoatNode = shine;
  if (glow) made.emissiveNode = glow;
  if (hole) {
    made.opacityNode = hole;
    made.alphaTest = 0.5;
  }
  if (depth) made.depthNode = depth;
  if (shape) made.positionNode = placed(shape);
  made.name = name;
  made.side = side;
  return { made, hole };
};
