import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { writer } from "../../../tools/models/glb.ts";
import type { Vehicle } from "../traffic/vehicle-renderer.ts";
import { io, shellOf } from "./gltf-source.ts";
import { builder, p3 } from "./shapes.ts";

const [to] = process.argv.slice(2),
  write = writer(io, true),
  NAME = "police-1",
  BLACK = "#0c0d0f",
  LENS = "#c3cbd0",
  ROOF = 1.865,
  BAR = 0.1,
  LEVELS = ["near", "far"];
if (existsSync(`${to}/rides/${NAME}.json`))
  throw new Error(
    `${NAME} is there already and the page may read it: choose a new name here and in the lists of the traffic`,
  );
const rides: Vehicle[] = JSON.parse(readFileSync(`${to}/rides/index.json`, "utf8")),
  suv = rides.find((v) => v.id === "suv");
if (!suv) throw new Error("no suv");
const lamps = (b: ReturnType<typeof builder>) => {
  for (const s of [1, -1]) b.box(0.05, 0.07, 0.16, BLACK, s * 0.5, ROOF + 0.02, BAR);
  b.box(1.16, 0.022, 0.27, BLACK, 0, ROOF + 0.058, BAR);
  b.add(new RoundedBoxGeometry(1.2, 0.058, 0.29, b.fine ? 3 : 1, 0.024), LENS, { m: b.at(0, ROOF + 0.095, BAR) });
  if (b.fine) for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) b.box(0.014, 0.061, 0.293, "#5d666c", x, ROOF + 0.095, BAR);
};
const push = (b: ReturnType<typeof builder>) => {
  for (const s of [1, -1]) {
    b.box(0.035, 0.7, 0.09, BLACK, s * 0.3, 0.77, 2.6);
    b.tube(
      [
        p3(s * 0.3, 1.03, 2.6),
        p3(s * 0.62, 1.03, 2.56),
        p3(s * 0.84, 0.99, 2.45),
        p3(s * 0.9, 0.86, 2.4),
        p3(s * 0.9, 0.7, 2.4),
        p3(s * 0.84, 0.57, 2.45),
        p3(s * 0.62, 0.53, 2.56),
        p3(s * 0.3, 0.53, 2.6),
      ],
      0.021,
      BLACK,
    );
  }
  for (const y of [1.03, 0.78, 0.53]) b.tube([p3(-0.3, y, 2.6), p3(0.3, y, 2.6)], 0.021, BLACK, { sides: 8 });
};
const list = [],
  models: [string, ((b: ReturnType<typeof builder>) => void)[], number][] = [
    ["police-suv", [lamps], suv.front],
    ["guard-suv", [lamps, push], 2.65],
  ];
for (const [id, gear, front] of models) {
  for (const level of LEVELS) {
    const base = await shellOf(`${to}/rides/suv-${level}.glb`),
      b = builder(level === "near"),
      n = base.at.length / 3;
    for (const make of gear) make(b);
    const { h } = b,
      at = [...base.at, ...h.at],
      up = [...base.up, ...h.up],
      tone = [...base.tone.map((v) => Math.round(v * 255)), ...h.tone],
      part = [...base.part, ...h.part],
      index = [...base.index, ...h.index.map((k) => k + n)],
      path = `${to}/rides/${id}-1-${level}.glb`;
    const count = await write(
      path,
      new Float32Array(at),
      new Float32Array(up),
      {
        COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(tone), true],
        _PART: ["SCALAR", 1, Uint8Array, new Uint8Array(part), false],
      },
      new Uint32Array(index),
    );
    console.log(id, level, count, "triangles, of the gear", h.index.length / 3, statSync(path).size, "bytes");
  }
  list.push({ ...suv, id, file: `${id}-1`, front, long: +(front - suv.rear).toFixed(2), tall: 1.99 });
}
writeFileSync(`${to}/rides/${NAME}.json`, JSON.stringify(list));
