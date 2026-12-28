import type * as THREE from "three/webgpu";
import type { Node } from "three/webgpu";
import { float, positionWorld, smoothstep, texture, uv, vec2 } from "three/tsl";

type F = Node<"float">;
export const sawn = (noise: THREE.Texture): { shade: F; rough: F } => {
  const along = uv(),
    streak = texture(noise, vec2(along.y.mul(1.9), along.x.mul(0.21))).b,
    fibre = texture(noise, vec2(along.y.mul(9), along.x.mul(0.6))).b,
    age = texture(noise, positionWorld.xz.div(5)).g,
    dark = smoothstep(0.5, 0.72, streak).mul(0.3).add(fibre.sub(0.5).mul(0.45));
  return {
    shade: age.sub(0.5).mul(0.35).add(0.98).sub(dark) as unknown as F,
    rough: float(0.72).add(streak.sub(0.5).mul(0.35)).clamp(0.5, 0.95) as unknown as F,
  };
};
