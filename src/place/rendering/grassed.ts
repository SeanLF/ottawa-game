import { attribute, mix, positionWorld, step, vec4 } from "three/tsl";
import type * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { partGrassBare } from "../../base/drawing/shader-nodes/weather-shader.ts";
import type { World } from "./city-materials.ts";
import { LOOKS, STEPS, STYLES } from "./facade-table.ts";
import { sodOf, tufted } from "./ground.ts";
import * as shapes from "./vertex-animation.ts";

const GRASS = LOOKS.indexOf("grass");

export const grassed = <T extends THREE.NodeMaterial>(world: World, m: T): T => {
  const id = attribute<"vec4">("color", "vec4")
      .a.mul(STEPS * STYLES)
      .add(0.5)
      .floor(),
    is = step(id.div(STYLES).floor().sub(GRASS).abs(), 0.5),
    xz = positionWorld.xz,
    lawn = sodOf(world, xz).mul(tufted(xz)),
    was = vec4(m.colorNode as unknown as Node<"vec4">),
    bare = partGrassBare(shapes.live.season.x);
  m.colorNode = vec4(mix(was.rgb, lawn, is.mul(bare)), was.a);
  return m;
};
