import { fwidth, length, smoothstep, step, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";
import { chanceNode } from "../../base/core/hash-noise.ts";
import { spots, type World } from "../../base/drawing/shader-nodes/weather-shader.ts";
import rules from "./road-repairs.json" with { type: "json" };

type F = Node<"float">;
type V2 = Node<"vec2">;
export const mended = ({ noise }: World, xz: V2, along: V2): F => {
  const { crack, patch } = rules,
    pixel = length(fwidth(xz)),
    sway = spots(noise, crack.span, xz).rb.sub(0.5).mul(crack.sway),
    apart = vec2(...(crack.apart as [number, number])),
    lane = along.add(sway).div(apart),
    off = lane.fract().sub(0.5).abs().mul(apart),
    there = step(vec2(1 - crack.share), vec2(chanceNode(vec2(lane.x.floor(), 3)), chanceNode(vec2(7, lane.y.floor())))),
    seams = smoothstep(vec2(crack.half), vec2(pixel.mul(0.7).add(crack.half)), off)
      .oneMinus()
      .mul(there),
    sealed = seams.x
      .max(seams.y)
      .mul(smoothstep(crack.from, crack.from + 0.06, spots(noise, crack.patches, xz).g))
      .mul(smoothstep(crack.gone / 3, crack.gone, pixel).oneMinus()),
    size = vec2(...(patch.size as [number, number])),
    at = along.div(size),
    rim = at.fract().sub(0.5).abs().oneMinus().sub(0.5).mul(size),
    inside = rim.x.min(rim.y).sub(patch.gap),
    cut = smoothstep(0, pixel.add(0.02), inside).mul(step(1 - patch.share, chanceNode(at.floor()))),
    joint = smoothstep(pixel.add(patch.joint), 0, inside.abs()).mul(step(1 - patch.share, chanceNode(at.floor())));
  return cut.mul(patch.dark).oneMinus().mul(joint.max(sealed).mul(crack.dark).oneMinus());
};
