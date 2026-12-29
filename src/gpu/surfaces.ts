import * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { diffuseColor, Discard, float, materialAlphaTest, materialOpacity, varying, vec3, vec4 } from "three/tsl";
import { rowOf } from "../contracts/surfaces.ts";
import type { Parts, Placed, Surface } from "../draw/blocks/surface.ts";
import { coachwork } from "./coachwork.ts";
import { Glazing, Paint, Stuff } from "./light";
import { place, placed } from "./shapes";
import { metal, painted, stoneSkin, type World } from "./skins";

type V3 = Node<"vec3">;
type F = Node<"float">;
class Unlit extends THREE.MeshBasicNodeMaterial {
  override setupDiffuseColor(): void {
    const alpha = (this.opacityNode as F | null) ?? materialOpacity;
    diffuseColor.assign(vec4((this.colorNode as V3 | null) ?? vec3(1), alpha));
    if (this.alphaTest > 0) Discard(alpha.lessThanEqual(materialAlphaTest));
  }
}

const bare = (world: World, look: Parts["look"], base: V3): THREE.MeshStandardNodeMaterial => {
  const row = rowOf(look);
  if (row.scan) return stoneSkin(world, row.scan, base, row.rough, row.weather) as THREE.MeshStandardNodeMaterial;
  if (row.worn) return painted(world, base, row.rough, row.weather);
  if (row.metal) return metal(world, base, row.rough, row.metal);
  const Coated = look === "coachwork" ? Paint : Glazing;
  const m = row.coat ? new Coated({ clearcoat: row.coat, clearcoatRoughness: 0.06 }) : new Stuff();
  m.colorNode = base;
  m.roughnessNode = float(row.rough);
  m.metalnessNode = float(0);
  return m;
};
const finished = (
  made: THREE.MeshStandardNodeMaterial,
  { rough, metal: steel, glow, shine }: Pick<Parts, "rough" | "metal" | "glow" | "shine">,
): void => {
  made.roughnessNode = rough ?? made.roughnessNode;
  made.metalnessNode = steel ?? made.metalnessNode;
  made.emissiveNode = glow ?? made.emissiveNode;
  if (shine && "clearcoatNode" in made) made.clearcoatNode = shine;
};
const worn = (world: World, made: Paint, colour: V3, shine: F | undefined, panel: Placed): void => {
  const body = shine ?? (float(1) as unknown as F),
    seen = coachwork(world, { colour, rough: made.roughnessNode as unknown as F, body, panel });
  made.colorNode = seen.colour;
  made.roughnessNode = seen.rough;
  made.clearcoatNode = body.mul(seen.coat);
  made.clearcoatNormalNode = seen.coatNormal;
};

export const surfaced = (world: World, surface: Surface): { made: THREE.NodeMaterial; hole?: F } => {
  const {
      look,
      tone,
      pixel,
      normal,
      unlit,
      rough,
      metal: steel,
      shine,
      glow,
      hole,
      depth,
      shape,
      panel,
    } = surface.parts(),
    base = pixel ?? (tone ? (varying(tone) as V3) : vec3(1)),
    made = unlit ? new Unlit() : bare(world, look, base as unknown as V3);
  if (unlit) made.colorNode = base;
  if (normal) made.normalNode = normal;
  if (made instanceof THREE.MeshStandardNodeMaterial) finished(made, { rough, metal: steel, glow, shine });
  if (panel && made instanceof Paint) worn(world, made, base as unknown as V3, shine, panel);
  if (hole) {
    made.opacityNode = hole;
    made.alphaTest = surface.alphaTest || 0.5;
  }
  if (depth) made.depthNode = depth;
  if (shape) place(made, placed(shape));
  const {
      name,
      side,
      transparent,
      opacity,
      depthTest,
      depthWrite,
      fog,
      alphaToCoverage,
      blending,
      toneMapped,
      stencilWrite,
      stencilRef,
      stencilFunc,
      stencilZPass,
    } = surface,
    { polygonOffset, polygonOffsetFactor, polygonOffsetUnits } = surface;
  Object.assign(made, {
    name,
    side,
    transparent,
    opacity,
    depthTest,
    depthWrite,
    alphaToCoverage,
    blending,
    toneMapped,
    stencilWrite,
    stencilRef,
    stencilFunc,
    stencilZPass,
    polygonOffset,
    polygonOffsetFactor,
    polygonOffsetUnits,
  });
  made.fog = fog;
  return { made, hole };
};
