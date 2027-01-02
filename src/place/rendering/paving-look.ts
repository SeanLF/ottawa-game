import { mix, positionWorld, smoothstep, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";
import type { Pattern } from "../../base/contracts/paving.ts";
import patterns from "../../base/contracts/paving-patterns.json" with { type: "json" };
import { spots, type World } from "../../base/drawing/shader-nodes/weather-shader.ts";
import type { Name } from "./texture-sets.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;

export const LAID: Record<
  Exclude<Pattern, "calcada" | "kerb" | "slab" | "stone">,
  readonly [Name, number, readonly [number, number, number]]
> = {
  fans: ["fans", 2.4, [0.3, 0.275, 0.24]],
  herringbone: ["herringbone", 1.98, [0.29, 0.19, 0.145]],
  flags: ["flags", 2.4, [0.36, 0.335, 0.29]],
  cobbles: ["cobbles", 2, [0.29, 0.265, 0.23]],
};

export const mossy = (world: World, stone: V3, high: F, pattern: Pattern): V3 => {
  const row = patterns[pattern] as { moss?: number };
  if (!row.moss) return stone;
  const joint = smoothstep(0.3, 0.66, high).oneMinus(),
    patch = smoothstep(0.45, 0.75, spots(world.noise, 2.3, positionWorld.xz).a),
    grow = joint.mul(patch).mul(row.moss).clamp(0, 1);
  return mix(stone, vec3(0.085, 0.115, 0.035), grow);
};
