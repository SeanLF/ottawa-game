import { mix, smoothstep, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

const LIGHTS = [
    [0.1, 0.36, 1.0],
    [0.05, 0.72, 0.8],
    [0.42, 0.2, 1.0],
    [1.0, 0.22, 0.52],
    [1.0, 0.5, 0.14],
    [0.16, 0.8, 0.42],
  ] as const,
  TONES = LIGHTS.map((c) => vec3(...c));
export const SLOW = 0.045;
const tone = (k: number) => TONES[k] as Node<"vec3">;
export const lampAt = (t: Node<"float">): Node<"vec3"> => {
  const k = t.mod(6),
    i = k.floor(),
    f = smoothstep(0.55, 1, k.fract());
  let out = mix(tone(5), tone(0), f);
  for (let n = 4; n >= 0; n -= 1) out = i.lessThan(n + 1).select(mix(tone(n), tone(n + 1), f), out) as Node<"vec3">;
  return out as Node<"vec3">;
};
