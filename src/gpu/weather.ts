import type * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { float, max, mix, normalWorldGeometry, positionWorld, smoothstep, step, vec3 } from "three/tsl";
import { spots } from "./sets.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
export interface World {
  noise: THREE.Texture;
  land: { map: THREE.Texture; x: number; z: number; wide: number } | null;
  night: F;
  snow?: F;
  wet?: F;
  ice?: F;
  old?: () => F;
}
interface Seen {
  colour: V3;
  rough: F;
}
const WHITE = vec3(0.74, 0.79, 0.86),
  GLAZE = vec3(0.42, 0.47, 0.52);
const rained = ({ noise, wet }: World, { colour, rough }: Seen, snow: F, up: F): Seen => {
  if (!wet) return { colour, rough };
  const at = positionWorld.xz,
    pool = smoothstep(
      0.55,
      0.66,
      spots(noise, 17, at)
        .g.mul(0.65)
        .add(spots(noise, 4, at).r.mul(0.35)),
    ).mul(step(0.985, up)),
    much = wet.mul(snow.oneMinus()),
    flat = smoothstep(0.55, 0.95, up);
  return {
    colour: colour.mul(much.mul(flat.mul(0.24).add(pool.mul(0.3)).add(0.16)).oneMinus()),
    rough: mix(rough, mix(rough.mul(0.62), float(0.12), pool), much.mul(flat.mul(0.75).add(0.25))) as unknown as F,
  };
};
const snowed = ({ noise, snow }: World, share: F | number, { colour, rough }: Seen, up: F): Seen => {
  if (!snow) return { colour, rough };
  const at = positionWorld.xz,
    drift = spots(noise, 13, at)
      .g.mul(0.6)
      .add(spots(noise, 2.6, at).a.mul(0.4)),
    lies = smoothstep(0, 0.16, snow.mul(share).sub(drift.mul(0.75).add(0.1))).mul(smoothstep(0.45, 0.8, up)),
    soft = WHITE.mul(spots(noise, 5, at).r.mul(0.22).add(0.86));
  return { colour: mix(colour, soft, lies), rough: mix(rough, float(0.85), lies) };
};
const frozen = ({ noise, ice }: World, { colour, rough }: Seen, up: F): Seen => {
  if (!ice) return { colour, rough };
  const cloudy = spots(noise, 3.1, positionWorld.xz).r,
    lies = ice.mul(max(smoothstep(0.3, 0.85, up), 0.35)) as unknown as F;
  return {
    colour: mix(colour.mul(lies.mul(0.22).oneMinus()), GLAZE, lies.mul(smoothstep(0.5, 0.75, cloudy)).mul(0.22)),
    rough: mix(rough, cloudy.mul(0.1).add(0.03), lies.mul(0.92)) as unknown as F,
  };
};
export const lying = (world: World, share: F | number, colour: V3, rough: F): Seen => {
  const up = normalWorldGeometry.y as unknown as F,
    wet = rained(world, { colour, rough }, world.snow ?? (float(0) as unknown as F), up);
  return frozen(world, snowed(world, share, wet, up), up);
};
