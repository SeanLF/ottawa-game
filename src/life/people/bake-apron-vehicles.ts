import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { writer } from "../../../tools/models/glb.ts";
import { belt } from "./apron-belt.ts";
import { gpu } from "./apron-gpu.ts";
import { tug } from "./apron-tug.ts";
import { io } from "./gltf-source.ts";
import { builder } from "./shapes.ts";

const [from, to] = process.argv.slice(2),
  write = writer(io, true),
  prefix = "apron-2";
const truck = JSON.parse(readFileSync(`${from}/index.json`, "utf8")).find((v: { id: string }) => v.id === "truck");
const list: object[] = [{ ...truck, id: "apron-truck", file: "truck" }];
if (existsSync(`${to}/${prefix}.json`)) throw new Error("Choose an empty staging folder");
for (const { row, draw } of [tug, belt, gpu]) {
  for (const level of ["near", "far"]) {
    const b = builder(level === "near");
    draw(b);
    const { h } = b;
    await write(
      `${to}/${prefix}-${row.id}-${level}.glb`,
      new Float32Array(h.at),
      new Float32Array(h.up),
      {
        COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(h.tone), true],
        _PART: ["SCALAR", 1, Uint8Array, new Uint8Array(h.part), false],
      },
      new Uint32Array(h.index),
    );
    console.log(row.id, level, h.index.length / 3);
  }
  const long = row.front - row.rear,
    base = row.wheels[row.wheels.length - 1][2] - row.wheels[0][2];
  list.push({ ...row, file: `${prefix}-${row.id}`, long, base: Math.abs(base), paints: false });
}
writeFileSync(`${to}/${prefix}.json`, JSON.stringify(list), { flag: "wx" });
