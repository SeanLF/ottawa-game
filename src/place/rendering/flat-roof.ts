import { float, mix, normalWorldGeometry, positionWorld, smoothstep, step } from "three/tsl";
import type { Node } from "three/webgpu";
import { spots, type World } from "../../base/drawing/shader-nodes/weather-shader.ts";
import { SURFACE_DEFAULT } from "./facade-table.ts";
import type { Stuff } from "./light.ts";
import { evenly } from "./texture-sets.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
const SHEET = 1.9;
export const flatRoof = (world: World, m: Stuff, light: F = float(SURFACE_DEFAULT.roofLight)): Stuff => {
  const at = positionWorld.xz,
    tone = m.colorNode as unknown as V3,
    grit = spots(world.noise, 0.7, at).a.mul(0.5).add(0.75),
    line = at.x.div(SHEET).fract().sub(0.5).abs().oneMinus().sub(0.5).mul(SHEET),
    footprint = at.x.fwidth(),
    seam = smoothstep(0.02, footprint.add(0.035), line)
      .oneMinus()
      .mul(smoothstep(0.5, 0.1, footprint)),
    up = step(0.98, normalWorldGeometry.y),
    grey = evenly(tone),
    felt = mix(grey, tone, 0.35)
      .mul(light.div(grey.max(light)))
      .mul(mix(1, grit, 0.5))
      .mul(seam.mul(0.3).oneMinus())
      .mul(spots(world.noise, 29, at).g.mul(0.2).add(0.9));
  m.colorNode = mix(tone, felt, up);
  m.roughnessNode = mix((m.roughnessNode as unknown as F | null) ?? float(0.8), 0.94, up);
  return m;
};
