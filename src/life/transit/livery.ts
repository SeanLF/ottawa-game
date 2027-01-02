import { mix, smoothstep, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

export const livery = (p: Node<"vec3">, span: Node<"vec2">): Node<"vec3"> => {
  const q = span.x.sub(p.z),
    edge = smoothstep(0.7, 3.6, q)
      .mul(-0.44)
      .add(1)
      .max(smoothstep(span.y.sub(6.2), span.y.add(0.4), q).pow(1.5).mul(2.7).add(0.56)),
    h = p.y.sub(edge),
    w = h.fwidth().add(0.004),
    red = smoothstep(w.negate(), w, h).oneMinus(),
    line = smoothstep(w.negate(), w, h.sub(0.07)).mul(smoothstep(w.negate(), w, h.sub(0.115)).oneMinus());
  return mix(vec3(0.8, 0.81, 0.8), vec3(0.56, 0.018, 0.014), red.max(line));
};
