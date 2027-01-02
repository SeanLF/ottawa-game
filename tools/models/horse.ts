import { readFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { slim, writer } from "./glb.ts";

const [from, to] = process.argv.slice(2),
  raw = <T extends Float32Array | Uint32Array | Uint8Array>(k: string, T: new (buffer: ArrayBufferLike) => T) => {
    const b = readFileSync(`${from}/horse.${k}`);
    return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  };
const COAT = 15634,
  GOAL = 6800;
const at = raw("v", Float32Array),
  up = raw("n", Float32Array),
  uv = raw("uv", Float32Array),
  tri = raw("t", Uint32Array),
  bone = raw("b", Uint8Array),
  share = raw("w", Float32Array),
  n = at.length / 3,
  soft = new Float32Array(n * 8),
  four = new Uint8Array(n * 4),
  sum = new Uint8Array(n * 4);
for (let k = 0; k < n; k += 1) {
  soft.set(
    [
      up[k * 3],
      up[k * 3 + 1],
      up[k * 3 + 2],
      uv[k * 2],
      uv[k * 2 + 1],
      share[k * 3],
      share[k * 3 + 1],
      bone[k * 3] / 24,
    ],
    k * 8,
  );
  const b = Math.round(share[k * 3 + 1] * 255),
    c = Math.round(share[k * 3 + 2] * 255);
  four.set(bone.subarray(k * 3, k * 3 + 3), k * 4);
  sum.set([255 - b - c, b, c], k * 4);
}
const coat = slim(tri.slice(0, COAT * 3), at, soft, 8, [0.3, 0.3, 0.3, 1.2, 1.2, 0.1, 0.1, 0.05], GOAL, 0.02),
  index = new Uint32Array([...coat, ...tri.subarray(COAT * 3)]);
console.log(
  await writer(new NodeIO())(
    `${to}/horse-near.glb`,
    at,
    up,
    {
      TEXCOORD_0: ["VEC2", 2, Float32Array, uv],
      JOINTS_0: ["VEC4", 4, Uint8Array, four],
      WEIGHTS_0: ["VEC4", 4, Uint8Array, sum, true],
    },
    index,
  ),
  "triangles",
);
