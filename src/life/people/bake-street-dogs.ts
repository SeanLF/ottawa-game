import { existsSync, readFileSync, statSync } from "node:fs";
import { type Extra, writer } from "../../../tools/models/glb.ts";
import { io } from "./gltf-source.ts";

const [from, to] = process.argv.slice(2),
  write = writer(io, true);
for (const breed of ["husky", "shiba"])
  for (const level of ["near", "far"]) {
    const raw = <T extends Float32Array | Uint32Array | Uint8Array>(
        end: string,
        T: new (buffer: ArrayBufferLike) => T,
      ) => {
        const b = readFileSync(`${from}/dog-2-${breed}-${level}.${end}`);
        return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
      },
      path = `${to}/dog-2-${breed}-${level}.glb`;
    if (existsSync(path)) throw new Error(`${path} is there already and the page may read it: choose a new name`);
    const extra: Extra = {
      COLOR_0: ["VEC4", 4, Uint8Array, raw("c", Uint8Array), true],
      JOINTS_0: ["VEC4", 4, Uint8Array, raw("b", Uint8Array), false],
      WEIGHTS_0: ["VEC4", 4, Float32Array, raw("w", Float32Array), false],
    };
    console.log(
      breed,
      level,
      await write(path, raw("v", Float32Array), raw("n", Float32Array), extra, raw("t", Uint32Array)),
      "triangles",
      Math.round(statSync(path).size / 1024),
      "KB",
    );
  }
