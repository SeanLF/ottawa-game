// @ts-nocheck
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { writer } from "../../tools/models/glb.ts";
import { builder, KIND, p3 } from "./shapes.ts";
import { io, shellOf } from "./source.ts";

const [to] = process.argv.slice(2),
  write = writer(io, true),
  NAME = "rescue-1",
  BLACK = "#0c0d0f",
  LENS = "#c3cbd0",
  RED = "#b3121a",
  BLUE = "#1d4f9e",
  SILVER = "#b4babf",
  SEAM = "#7c848a",
  LEVELS = ["near", "far"];
if (existsSync(`${to}/rides/${NAME}.json`))
  throw new Error(
    `${NAME} is there already and the page may read it: choose a new name here and in the lists of the traffic`,
  );
const all = JSON.parse(readFileSync(`${to}/rides/index.json`, "utf8")),
  painted = { kind: KIND.paint };
const bar = (b, y, z, wide) => {
  b.box(wide - 0.1, 0.05, 0.2, BLACK, 0, y, z);
  b.add(new RoundedBoxGeometry(wide, 0.12, 0.28, b.fine ? 3 : 1, 0.03), LENS, { m: b.at(0, y + 0.08, z) });
  for (const s of [1, -1]) b.box(wide * 0.26, 0.09, 0.285, RED, s * wide * 0.33, y + 0.08, z);
  if (b.fine)
    for (let x = -wide / 2 + 0.2; x < wide / 2 - 0.1; x += 0.2) b.box(0.012, 0.122, 0.284, "#5d666c", x, y + 0.08, z);
};
/** The raised roof over the stretcher, lamps before and behind it, and one plain band around the sides and the back. */
const ambulance = (b) => {
  b.add(new RoundedBoxGeometry(1.38, 0.5, 3, b.fine ? 4 : 1, 0.1), "#ffffff", { ...painted, m: b.at(0, 2.19, -0.72) });
  bar(b, 2.09, 1.12, 1.24);
  for (const s of [1, -1]) {
    b.box(0.2, 0.1, 0.04, RED, s * 0.5, 2.32, -2.225);
    b.box(0.025, 0.17, 3.95, BLUE, s * 0.925, 1.03, -0.22);
    b.box(0.025, 0.035, 3.95, BLUE, s * 0.922, 0.9, -0.22);
    if (b.fine) for (const z of [-1.5, -0.2]) b.box(0.02, 0.09, 0.16, LENS, s * 0.7, 2.3, z);
  }
  b.box(1.5, 0.17, 0.03, BLUE, 0, 1.03, -2.47);
};
/** Lockers with shutters on both sides, a white band, the hose bed and the ladder on top. */
const engine = (b) => {
  b.box(2.5, 1.42, 4.96, "#ffffff", 0, 1.97, -0.6, painted);
  b.box(2.3, 0.2, 4.96, BLACK, 0, 1.2, -0.6);
  for (const s of [1, -1]) {
    b.box(0.02, 0.1, 4.96, "#eceeec", s * 1.255, 1.36, -0.6);
    for (const z of [-2.26, -0.6, 1.06]) {
      b.box(0.02, 0.98, 1.42, SILVER, s * 1.256, 1.97, z);
      b.box(0.05, 0.05, 0.5, BLACK, s * 1.27, 1.54, z);
      if (b.fine) for (let y = 1.62; y < 2.44; y += 0.1) b.box(0.008, 0.012, 1.4, SEAM, s * 1.268, y, z);
    }
    b.box(0.06, 0.16, 4.96, SILVER, s * 1.2, 2.76, -0.6);
    b.box(0.2, 0.12, 0.05, RED, s * 1.08, 2.5, -3.1);
    b.box(0.16, 0.95, 0.02, "#e3b80f", s * 1.1, 1.85, -3.095);
    b.tube([p3(s * 0.22 - 0.62, 2.95, -3), p3(s * 0.22 - 0.62, 2.95, 1.75)], 0.035, SILVER, { sides: 8 });
  }
  for (let z = -2.85; z < 1.7; z += b.fine ? 0.3 : 0.6)
    b.tube([p3(-0.84, 2.95, z), p3(-0.4, 2.95, z)], 0.018, SILVER, { sides: 6 });
  for (const z of [-2.6, 1.3]) b.box(0.6, 0.2, 0.08, BLACK, -0.62, 2.82, z);
  b.box(0.95, 0.12, 3.6, "#c9b27a", 0.55, 2.74, -1.1);
  if (b.fine)
    for (let x = 0.14; x < 1; x += 0.11)
      b.tube([p3(x, 2.81, -2.85), p3(x, 2.81, 0.65)], 0.042, "#d8c591", { sides: 7 });
  b.box(1.9, 0.9, 0.02, SILVER, 0, 1.9, -3.09);
  if (b.fine)
    for (const x of [-0.6, 0, 0.6]) b.tube([p3(x, 1.8, -3.09), p3(x, 1.8, -3.17)], 0.075, "#8c1d1d", { sides: 12 });
  bar(b, 2.82, 2.9, 1.7);
};
const list = [],
  away = {
    van: (tone, p) => p.every(([x, y, z]) => (y > 2.02 || z < -2.38) && y > 1.03) && tone.every((v) => v === 2),
    truck: (_, p) => p.every(([, y, z]) => y > 1.24 && z < 2),
  };
for (const [id, from, gear, tall] of [
  ["ambulance", "van", ambulance, 2.46],
  ["firetruck", "truck", engine, 3.05],
]) {
  const model = all.find((v) => v.id === from);
  for (const level of LEVELS) {
    const base = await shellOf(`${to}/rides/${from}-${level}.glb`),
      b = builder(level === "near"),
      n = base.at.length / 3,
      kept = [];
    for (let k = 0; k < base.index.length; k += 3) {
      const c = base.index.slice(k, k + 3),
        tone = base.tone.slice(c[0] * 4, c[0] * 4 + 3).map((v) => Math.round(v * 255));
      if (
        !away[from](
          tone,
          c.map((q) => base.at.slice(q * 3, q * 3 + 3)),
        )
      )
        kept.push(...c);
    }
    gear(b);
    const { h } = b,
      at = [...base.at, ...h.at],
      up = [...base.up, ...h.up],
      tone = [...base.tone.map((v) => Math.round(v * 255)), ...h.tone],
      part = [...base.part, ...h.part],
      index = [...kept, ...h.index.map((k) => k + n)],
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
    console.log(
      id,
      level,
      count,
      "triangles, of the gear",
      h.index.length / 3,
      "taken off",
      (base.index.length - kept.length) / 3,
      statSync(path).size,
      "bytes",
    );
  }
  list.push({ ...model, id, file: `${id}-1`, tall });
}
writeFileSync(`${to}/rides/${NAME}.json`, JSON.stringify(list));
