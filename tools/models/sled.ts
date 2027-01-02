import { readFileSync, statSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptEncoder } from "meshoptimizer";
import { type Extra, writer } from "./glb.ts";

const [from, to] = process.argv.slice(2),
  write = writer(
    new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder }),
    true,
  );
for (const level of ["near", "far"]) {
  const raw = <T extends Float32Array | Uint32Array | Uint8Array>(k: string, T: new (buffer: ArrayBufferLike) => T) => {
      const b = readFileSync(`${from}/sled-dog-${level}.${k}`);
      return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    },
    path = `${to}/sled-dog-${level}.glb`;
  const extra: Extra = {
    COLOR_0: ["VEC4", 4, Uint8Array, raw("c", Uint8Array), true],
    JOINTS_0: ["VEC4", 4, Uint8Array, raw("b", Uint8Array), false],
    WEIGHTS_0: ["VEC4", 4, Float32Array, raw("w", Float32Array), false],
  };
  console.log(
    level,
    await write(path, raw("v", Float32Array), raw("n", Float32Array), extra, raw("t", Uint32Array)),
    "triangles",
    Math.round(statSync(path).size / 1024),
    "KB",
  );
}
