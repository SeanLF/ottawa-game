import type { Node } from "three/webgpu";
import { float, mix, normalWorldGeometry, positionWorld, smoothstep, step, vec3 } from "three/tsl";
import type { Stuff } from "./light.ts";
import { evenly, spots } from "./sets.ts";
import type { World } from "./weather.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
const SHEET = 1.9;
export const flatRoof = (world: World, m: Stuff): Stuff => {
  const at = positionWorld.xz,
    tone = m.colorNode as unknown as V3,
    grit = spots(world.noise, 0.7, at).a.mul(0.5).add(0.75),
    line = at.x.div(SHEET).fract().sub(0.5).abs().oneMinus().sub(0.5).mul(SHEET),
    seam = smoothstep(0.02, at.x.fwidth().add(0.035), line)
      .oneMinus()
      .mul(smoothstep(0.5, 0.1, at.x.fwidth())),
    damp = smoothstep(0.5, 0.72, spots(world.noise, 11, at).r.add(spots(world.noise, 2.2, at).a.mul(0.2))),
    up = step(0.98, normalWorldGeometry.y),
    felt = mix(vec3(evenly(tone)), tone, 0.5)
      .mul(mix(1, grit, 0.5))
      .mul(seam.mul(0.3).oneMinus())
      .mul(damp.mul(0.28).oneMinus());
  m.colorNode = mix(tone, felt, up);
  m.roughnessNode = mix((m.roughnessNode as unknown as F | null) ?? float(0.8), 0.94, up);
  return m;
};
