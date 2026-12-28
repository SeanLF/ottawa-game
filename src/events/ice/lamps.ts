import type { Node } from "three/webgpu";
import { mix, smoothstep, vec3 } from "three/tsl";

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
export const LAMPS = `vec3 lampI(float t) { ${LIGHTS.map((c, k) => `vec3 l${k} = vec3(${c.map((v) => v.toFixed(2)).join(", ")});`).join(" ")} float k = mod(t, 6.0), f = smoothstep(0.55, 1.0, fract(k)); k = floor(k); return ${LIGHTS.slice(
  1,
)
  .map((_, k) => `k < ${k + 1}.0 ? mix(l${k}, l${k + 1}, f) : `)
  .join("")}mix(l5, l0, f); }`;
const tone = (k: number) => TONES[k] as Node<"vec3">;
export const lampAt = (t: Node<"float">): Node<"vec3"> => {
  const k = t.mod(6),
    i = k.floor(),
    f = smoothstep(0.55, 1, k.fract());
  let out = mix(tone(5), tone(0), f);
  for (let n = 4; n >= 0; n -= 1) out = i.lessThan(n + 1).select(mix(tone(n), tone(n + 1), f), out) as Node<"vec3">;
  return out as Node<"vec3">;
};
