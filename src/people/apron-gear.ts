import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { CylinderGeometry } from "three";
import { writer } from "../../tools/models/glb.ts";
import { builder, DARK, RUBBER } from "./shapes.ts";
import { io } from "./source.ts";

type Builder = ReturnType<typeof builder>;
type Wheel = [x: number, y: number, z: number, r: number];
interface Make {
  row: { id: string; front: number; rear: number; tall: number; wide: number; wheels: Wheel[] };
  draw: (b: Builder) => void;
}

const [from, to] = process.argv.slice(2),
  write = writer(io, true),
  prefix = "apron-1",
  WHITE = "#d6d6d0",
  YELLOW = "#d9a514",
  GREY = "#7c8084";
const axles = (wide: number, r: number, ...zs: number[]): Wheel[] =>
  zs.flatMap((z) => [-wide, wide].map((x): Wheel => [x, r, z, r]));
const tug: Make = {
  row: { id: "apron-tug", front: 1.3, rear: -1.6, tall: 2.12, wide: 1.6, wheels: axles(0.72, 0.35, 0.85, -0.85) },
  draw: (b) => {
    b.box(1.5, 0.7, 2.6, WHITE, 0, 0.75, 0);
    b.box(1.5, 0.5, 0.9, YELLOW, 0, 1.3, 0.8);
    b.box(1.4, 1, 0.1, DARK, 0, 1.55, -1);
    b.box(1.5, 0.08, 1.4, WHITE, 0, 2.08, -0.4);
    for (const x of [-0.7, 0.7]) b.box(0.08, 0.9, 0.08, GREY, x, 1.6, 0.2);
    b.box(0.1, 0.08, 0.5, DARK, 0, 0.55, -1.45);
  },
};
const belt: Make = {
  row: { id: "apron-belt", front: 4.1, rear: -3.6, tall: 2.9, wide: 2.1, wheels: axles(0.95, 0.4, 1.1, -2.9) },
  draw: (b) => {
    b.box(1.9, 0.55, 5.4, WHITE, 0, 0.75, -0.9);
    b.box(1.1, 0.22, 7.8, DARK, 0, 1.9, 0.2, { rx: -0.2 });
    for (const x of [-0.62, 0.62]) b.box(0.08, 0.18, 7.8, YELLOW, x, 2.1, 0.2, { rx: -0.2 });
    b.box(0.9, 0.9, 0.16, GREY, 0, 1.2, -2.4);
    b.box(0.9, 1.5, 0.16, GREY, 0, 1.6, 1.4);
    b.box(0.6, 0.9, 0.9, YELLOW, -0.85, 1.4, 1.2);
  },
};
const gpu: Make = {
  row: { id: "apron-gpu", front: 1.9, rear: -1.25, tall: 1.6, wide: 1.7, wheels: axles(0.75, 0.3, 0.8, -0.8) },
  draw: (b) => {
    b.box(1.5, 1.1, 2.3, YELLOW, 0, 0.95, -0.1);
    b.box(1.3, 0.1, 2, GREY, 0, 1.55, -0.1);
    b.box(0.05, 0.5, 0.7, DARK, 0.77, 1, -0.4);
    b.box(0.1, 0.08, 0.9, DARK, 0, 0.5, 1.45);
  },
};
const truck = JSON.parse(readFileSync(`${from}/index.json`, "utf8")).find((v: { id: string }) => v.id === "truck");
const list: object[] = [{ ...truck, id: "apron-truck", file: "truck" }];
if (existsSync(`${to}/${prefix}.json`)) throw new Error("Choose an empty staging folder");
for (const { row, draw } of [tug, belt, gpu]) {
  for (const level of ["near", "far"]) {
    const b = builder(level === "near");
    draw(b);
    row.wheels.forEach(([x, y, z, r], k) => {
      const m = b.at(x, y, z, 0, 0, Math.PI / 2);
      b.add(new CylinderGeometry(r, r, 0.26, b.fine ? 20 : 8), RUBBER, { part: k + 1, m });
      b.add(new CylinderGeometry(r * 0.45, r * 0.45, 0.28, b.fine ? 8 : 4), GREY, { part: k + 1, m });
    });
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
  }
  const long = row.front - row.rear,
    base = row.wheels[0][2] - row.wheels[row.wheels.length - 1][2];
  list.push({ ...row, file: `${prefix}-${row.id}`, long, base, paints: false });
}
writeFileSync(`${to}/${prefix}.json`, JSON.stringify(list), { flag: "wx" });
