import { uniform, uniformArray } from "three/tsl";
import { uLit, uShut } from "../../core/shared-uniforms.ts";

export const now = { time: uniform(0), night: uniform(0), snow: uniform(0), flash: uniform(0), fresh: uniform(0) };
const shared = (values: Float32Array) => {
  const copy = Array.from(values),
    node = uniformArray<"float">(copy, "float");
  node.onRenderUpdate(() => {
    for (let k = 0; k < copy.length; k += 1) copy[k] = values[k];
  });
  return node;
};
export const shut = shared(uShut.value),
  lights = shared(uLit.value);
