import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { BufferAttribute, BufferGeometry, CylinderGeometry } from "three";
import { slim, writer } from "../../../tools/models/glb.ts";
import car from "./decorated-car.json" with { type: "json" };
import { mirrored } from "./decorated-rows.ts";
import { io, shellOf } from "./gltf-source.ts";
import { builder, KIND, prism, RUBBER } from "./shapes.ts";
import sports from "./sports.json" with { type: "json" };
import { type Placed, things } from "./sports.ts";

const [from, to] = process.argv.slice(2),
  write = writer(io, true),
  NAME = "decorated-1",
  HORSE = { near: 360 },
  CHROME = 0.2;
if (existsSync(`${to}/rides/${NAME}.json`))
  throw new Error(`${NAME} is there already and the page may read it: choose a new name`);

type Draws = (b: unknown, row: Placed, from: { horse: BufferGeometry }) => void;
const horseOf = async () => {
  const s = await shellOf(`${from}/folk/cart-horse-far.glb`),
    at = new Float32Array(s.at),
    up = new Float32Array(s.up),
    index = slim(new Uint32Array(s.index), at, up, 3, [0.2, 0.2, 0.2], HORSE.near, 0.2),
    g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(at, 3));
  g.setAttribute("normal", new BufferAttribute(up, 3));
  g.setIndex(new BufferAttribute(index, 1));
  const tall = at.reduce((a: number, v: number, k: number) => (k % 3 === 1 ? Math.max(a, v) : a), 0),
    s2 = sports.horse.high / tall;
  return g.scale(s2, s2, s2);
};
const bodyOf = async (level: string) => {
  const base = await shellOf(`${from}/rides/sedan-${level}.glb`),
    tone = base.tone.map((v) => Math.round(v * 255));
  for (let k = 0; k < base.part.length; k += 1)
    if (base.part[k] && Math.max(...tone.slice(k * 4, k * 4 + 3)) > 255 * CHROME) tone.splice(k * 4, 3, 215, 222, 228);
  return { ...base, tone };
};
const plainBody = (wheels: number[][]) => {
  const b = builder(false),
    low = [
      [-2.45, 0.35],
      [-2.4, 1.05],
      [-1.5, 1.1],
      [0.9, 1.08],
      [2.3, 0.92],
      [2.7, 0.62],
      [2.6, 0.3],
    ],
    cabin = [
      [-1.6, 1.08],
      [-1, 1.49],
      [-0.1, 1.53],
      [0.95, 1.08],
    ];
  prism(b, low, -0.93, 0.93, "#ffffff", { kind: KIND.paint });
  prism(b, cabin, -0.78, 0.78, "#10161c", { kind: KIND.glass });
  wheels.forEach(([x, y, z, r], k) => {
    for (const [wide, out, round, colour] of [
      [0.26, 0, r, RUBBER],
      [0.02, 0.14, r * 0.6, "#d7dee4"],
    ] as const)
      b.add(new CylinderGeometry(round, round, wide, 8), colour, {
        part: k + 1,
        m: b.at(x + Math.sign(x) * out, y, z, 0, 0, Math.PI / 2),
      });
  });
  const { h } = b;
  return { at: h.at, up: h.up, tone: h.tone, part: h.part, index: h.index };
};
const sedan = JSON.parse(readFileSync(`${from}/rides/index.json`, "utf8")).find(
  (v: { id: string }) => v.id === "sedan",
);

const horse = await horseOf(),
  rows = mirrored(car.rows);
for (const level of ["near", "far"]) {
  const base = level === "near" ? await bodyOf(level) : plainBody(sedan.wheels),
    b = builder(level === "near");
  for (const row of rows) {
    if (level === "far" && !row.far) continue;
    if (row.kind === "glow") {
      if (b.fine) things.rod(b, { path: row.path, r: (row.r ?? 0.012) * 0.8, colour: row.colour });
    } else (things as unknown as Record<string, Draws>)[row.kind](b, row, { horse });
  }
  const { h } = b,
    n = base.at.length / 3,
    path = `${to}/rides/${NAME}-${level}.glb`,
    count = await write(
      path,
      new Float32Array([...base.at, ...h.at]),
      new Float32Array([...base.up, ...h.up]),
      {
        COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array([...base.tone, ...h.tone]), true],
        _PART: ["SCALAR", 1, Uint8Array, new Uint8Array([...base.part, ...h.part]), false],
      },
      new Uint32Array([...base.index, ...h.index.map((k) => k + n)]),
    );
  console.log(level, count, "triangles, of the things", h.index.length / 3, statSync(path).size, "bytes");
}
writeFileSync(
  `${to}/rides/${NAME}.json`,
  JSON.stringify([
    { ...sedan, id: "decorated", file: NAME, paints: false, front: 2.98, long: 5.6, wide: 2.3, tall: 2.05 },
  ]),
);
