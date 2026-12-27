// @ts-nocheck
import { CircleGeometry, CylinderGeometry } from "three";
import { existsSync, writeFileSync } from "node:fs";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { writer } from "../../tools/models/glb.ts";
import { builder, DARK, KIND, p3, prism, RUBBER } from "./shapes.ts";
import { io } from "./source.ts";
import spec from "../street/works.json" with { type: "json" };
import hauled from "../loads/loads.json" with { type: "json" };

const to = process.argv[2],
  prefix = "works-2",
  write = writer(io, true);
const steel = "#898e8b",
  glass = "#314a52",
  amber = "#ffac27",
  white = "#efeee7",
  green = "#42724f";
const { logs: PILE, tones: BARK } = hauled.loads["timber-truck"];
const levels = { near: 14000, far: 900 };
const rounded = (b, w, h, l, color, x, y, z, radius) => {
  if (b.fine) b.add(new RoundedBoxGeometry(w, h, l, 2, radius), color, { m: b.at(x, y, z) });
  else b.box(w, h, l, color, x, y, z);
};
const pane = { kind: KIND.glass };
/** The wheels come first; then what is loaded, and the parts that move when the load goes. Their rows are a code of the shader in src/traffic/wheels.ts, where the hinge is (y, z), and how far it turns. */
const LOAD = 21,
  MOVES = 22,
  GATE = 23;
const cab = (b, front, color, hood = 0) => {
  const z = front - 1.03 - hood;
  rounded(b, 2.38, 1.05, 2.02, color, 0, 1.43, z, 0.15);
  rounded(b, 2.18, 0.96, 1.68, color, 0, 2.42, z - 0.1, 0.13);
  b.box(1.94, 0.54, 0.025, glass, 0, 2.42, z + 0.748, pane);
  if (hood) rounded(b, 1.67, 0.66, hood + 0.16, color, 0, 1.45, front - hood / 2 - 0.09, 0.12);
  b.box(2.39, 0.21, 0.24, DARK, 0, 0.78, front - 0.12);
  b.box(1.15, 0.37, 0.035, DARK, 0, 1.36, front - 0.006);
  for (const s of [-1, 1]) {
    b.box(0.33, 0.16, 0.05, white, s * 0.79, 1.13, front - 0.016, { kind: KIND.lamp });
    b.box(0.027, 0.55, 1.13, glass, s * 1.09, 2.42, z + 0.06, pane);
    if (b.fine) {
      b.box(0.04, 0.57, 0.045, color, s * 1.108, 2.42, z - 0.32);
      b.box(0.17, 0.3, 0.16, DARK, s * 1.29, 2.23, z + 0.52);
      b.box(0.08, 0.06, 0.18, DARK, s * 1.19, 1.83, z - 0.32);
      b.box(0.27, 0.11, 0.7, steel, s * 1.06, 0.84, z - 0.57);
    }
  }
  if (b.fine) for (const y of [1.24, 1.31, 1.38, 1.45, 1.52]) b.box(1.06, 0.019, 0.035, steel, 0, y, front + 0.012);
};
const collection = (b) => {
  const hatch = { part: MOVES };
  rounded(b, 2.45, 1.92, 4.31, green, 0, 2.01, -0.76, 0.23);
  prism(
    b,
    [
      [-4.05, 1.05],
      [-4.02, 1.58],
      [-3.49, 2.85],
      [-2.85, 2.97],
      [-2.85, 1.02],
    ],
    -1.18,
    1.18,
    green,
    hatch,
  );
  b.box(1.79, 0.48, 0.07, DARK, 0, 1.36, -4.07, { rx: -0.1, ...hatch });
  b.box(2.33, 0.16, 0.39, steel, 0, 0.96, -3.98);
  for (const s of [-1, 1]) {
    b.box(0.15, 0.12, 0.16, amber, s * 1.01, 2.99, -2.54);
    b.box(0.09, 0.14, 0.26, amber, s * 1.194, 1.95, -3.54, hatch);
    if (b.fine) {
      for (const z of [-2.46, -1.59, -0.72, 0.15, 1.02]) b.box(0.055, 1.46, 0.08, "#355b3f", s * 1.221, 2.04, z);
      b.tube([p3(s * 1.179, 2.62, -2.91), p3(s * 1.179, 1.27, -3.96)], 0.058, steel, hatch);
    }
  }
};
const tipper = (b) => {
  const body = "#ba8b37",
    back = -4.05,
    front = 1.33;
  const tips = { part: MOVES };
  b.box(2.38, 0.22, 5.31, body, 0, 1.23, -1.36, tips);
  for (const s of [-1, 1]) {
    prism(
      b,
      [
        [back, 1.23],
        [-3.49, 2.3],
        [front, 2.3],
        [front, 1.23],
      ],
      s * 1.19 - 0.045,
      s * 1.19 + 0.045,
      body,
      tips,
    );
    if (b.fine)
      for (const z of [-3.25, -2.42, -1.59, -0.76, 0.07, 0.9])
        b.box(0.075, 0.93, 0.09, "#9d6d27", s * 1.232, 1.78, z, tips);
  }
  b.box(2.36, 1.19, 0.13, body, 0, 1.91, front, tips);
  b.box(2.32, 0.78, 0.16, body, 0, 1.71, -3.91, { rx: -0.34, part: GATE });
  const stock = { kind: spec.stock.tag, part: LOAD };
  prism(
    b,
    [
      [-3.65, 1.35],
      [-2.97, 1.92],
      [-0.82, 2.4],
      [0.74, 2.1],
      [1.17, 1.35],
    ],
    -1.1,
    1.1,
    "#968879",
    stock,
  );
  if (b.fine)
    for (let i = 0; i < 13; i += 1)
      b.box(
        0.22 + (i % 3) * 0.12,
        0.11,
        0.22,
        i % 2 ? "#a99b8c" : "#827767",
        Math.sin(i * 9) * 0.89,
        2.24 + Math.cos(i * 5) * 0.12,
        -0.81 + Math.sin(i * 7) * 0.8,
        { ...stock, rx: i },
      );
};
const stakes = [-4.55, -2.64, -0.35];
const logs = (b) => {
  b.box(2.34, 0.24, 6.43, DARK, 0, 1.13, -1.81);
  for (const z of stakes) {
    b.box(2.48, 0.17, 0.26, steel, 0, 1.34, z);
    for (const s of [-1, 1])
      b.box(0.1, 1.74, 0.14, "#373e3d", s * 1.14, 2.16, z, { part: s > 0 ? MOVES + stakes.indexOf(z) : 0 });
  }
  for (const [i, [x, y, r, back, front]] of PILE.entries()) {
    const o = { part: LOAD, sides: 9 };
    b.tube([p3(x, y, back), p3(x, y, front)], r, BARK[i % 2], o);
    if (b.fine) b.tube([p3(x, y, back - 0.012), p3(x, y, back + 0.02)], r * 0.85, "#c9a47a", o);
    else b.add(new CircleGeometry(r * 0.85, 5), "#c9a47a", { ...o, m: b.at(x, y, back - 0.012, 0, Math.PI) });
    if (b.fine) b.tube([p3(x, y, back - 0.017), p3(x, y, back + 0.016)], r * 0.48, "#b99165", o);
  }
  b.box(0.55, 1.42, 0.44, "#b96b37", 0.52, 1.96, 1.04);
  b.box(0.28, 0.31, 1.8, "#b96b37", 0.52, 2.78, 0.48, { rx: -0.37 });
  b.box(0.25, 0.22, 1.14, "#94644a", 0.52, 2.5, 0.05, { rx: 0.28 });
  b.box(0.61, 0.11, 0.39, DARK, 0.52, 2.57, -0.39);
};
const flatbed = (b) => {
  b.box(2.42, 0.19, 5.7, DARK, 0, 1.15, -1.22);
  b.box(2.36, 0.07, 5.56, steel, 0, 1.275, -1.2);
  b.box(2.41, 0.15, 0.82, DARK, 0, 1.07, -3.86, { rx: -0.32 });
  b.box(2.3, 0.75, 0.16, DARK, 0, 1.65, 1.49);
  b.box(0.64, 0.2, 0.31, DARK, 0, 1.46, 1.15);
  b.box(1.36, 0.14, 0.28, amber, 0, 2.97, 2.04);
  if (b.fine)
    for (const s of [-1, 1])
      for (const z of [-3.34, -2.38, -1.42, -0.46, 0.5]) b.box(0.19, 0.02, 0.047, DARK, s * 1.04, 1.32, z);
};
const farm = (b) => {
  rounded(b, 1.06, 0.8, 1.92, green, 0, 1.34, 1.16, 0.15);
  b.box(0.83, 0.56, 0.025, DARK, 0, 1.36, 2.123);
  b.box(0.95, 0.12, 0.19, DARK, 0, 0.71, 2.03);
  b.box(1.46, 0.15, 1.39, green, 0, 2.78, -0.45);
  b.box(1.24, 1.21, 1.21, glass, 0, 2.1, -0.45, pane);
  b.box(1.3, 0.32, 1.41, green, 0, 1.36, -0.45);
  for (const s of [-1, 1]) {
    b.box(0.41, 0.14, 1.35, green, s * 0.86, 1.69, -1.1);
    b.box(0.15, 0.13, 0.025, white, s * 0.31, 1.65, 2.13, { kind: KIND.lamp });
    for (const z of [-1.07, 0.17]) b.box(0.07, 1.22, 0.07, DARK, s * 0.63, 2.12, z);
    if (b.fine) b.box(0.33, 0.12, 0.53, steel, s * 0.66, 0.91, -0.22);
  }
  b.tube([p3(-0.43, 1.52, 0.55), p3(-0.43, 2.45, 0.55)], 0.071, DARK);
  b.box(0.47, 0.17, 0.49, DARK, 0, 0.58, -1.84);
};
const makes = [
  {
    id: "garbage-truck",
    front: 3.68,
    rear: -4.19,
    tall: 3.07,
    axles: [-2.74, -1.59, 2.46],
    color: white,
    body: collection,
    moves: { [MOVES]: [41, 2.93, -2.9, 1.05] },
  },
  {
    id: "dump-truck",
    front: 3.91,
    rear: -4.13,
    tall: 2.9,
    axles: [-2.75, -1.59, 2.59],
    color: "#c49b52",
    body: tipper,
    hood: 0.38,
    moves: { [LOAD]: [40, 1.15, -3.95, -0.85], [MOVES]: [41, 1.15, -3.95, -0.85], [GATE]: [41, 1.3, -4, -2.4] },
  },
  {
    id: "timber-truck",
    front: 4.36,
    rear: -5.48,
    tall: 3.07,
    axles: [-4.15, -2.93, 2.86],
    color: "#56717d",
    body: logs,
    hood: 0.87,
    moves: {
      [LOAD]: [40, 1.3, 0, 0],
      ...Object.fromEntries(stakes.map((z, k) => [MOVES + k, [41, 1.3, z, Math.PI / 2]])),
    },
  },
  {
    id: "tow-truck",
    front: 4.01,
    rear: -4.27,
    tall: 3.05,
    axles: [-2.31, 2.74],
    color: "#d4a754",
    body: flatbed,
    hood: 0.29,
  },
  { id: "farm-tractor", front: 2.14, rear: -2.0, tall: 2.86, axles: [-1.12, 1.48], body: farm },
];
const wheel = (b, { x, y, z, width, part }, tractor) => {
  const o = { part, sides: tractor ? 24 : 18 },
    s = Math.sign(x),
    out = x + (s * width) / 2;
  if (!b.fine) {
    b.add(new CylinderGeometry(y, y, width, 10), RUBBER, { part, m: b.at(x, y, z, 0, 0, Math.PI / 2) });
    if (tractor) b.tube([p3(x, y, z), p3(out + s * 0.023, y, z)], y * 0.56, "#d5b458", o);
    return;
  }
  b.tube([p3(x - width / 2, y, z), p3(x + width / 2, y, z)], y, RUBBER, o);
  b.tube([p3(x, y, z), p3(out + s * 0.023, y, z)], y * 0.58, tractor ? "#d5b458" : steel, o);
  b.tube([p3(out, y, z), p3(out + s * 0.065, y, z)], y * 0.24, DARK, o);
  if (tractor)
    for (let i = 0; i < 16; i += 1) {
      const a = (i * Math.PI) / 8,
        radius = y * 0.988;
      b.box(width * 0.91, 0.065, 0.11, "#212326", x, y + Math.cos(a) * radius, z + Math.sin(a) * radius, {
        part,
        rx: a,
      });
    }
};
const files = makes.flatMap(({ id }) => Object.keys(levels).map((level) => `${prefix}-${id}-${level}.glb`));
if ([...files, `${prefix}.json`].some((file) => existsSync(`${to}/${file}`)))
  throw new Error("Choose an empty staging folder");
const list = [];
for (const { id, front, rear, tall, axles, color, body, hood, moves } of makes) {
  const tractor = !color,
    wide = tractor ? 2.2 : 2.58,
    long = front - rear,
    file = `${prefix}-${id}`;
  const wheels = axles.flatMap((z, axle) =>
    [-1, 1].map((s, side) => {
      const y = tractor ? (z < 0 ? 0.81 : 0.43) : 0.51;
      return {
        x: s * (tractor ? (z < 0 ? 0.85 : 0.72) : 1.046),
        y,
        z,
        width: tractor ? (z < 0 ? 0.46 : 0.26) : z < 0 ? 0.4 : 0.31,
        part: axle * 2 + side + 1,
      };
    }),
  );
  for (const [level, max] of Object.entries(levels)) {
    const b = builder(level === "near"),
      { h } = b;
    b.box(
      tractor ? 0.71 : 1.16,
      tractor ? 0.54 : 0.43,
      long - 0.26,
      DARK,
      0,
      tractor ? 0.76 : 0.72,
      (front + rear) / 2,
    );
    if (color) {
      cab(b, front, color, hood);
      b.box(2.35, 0.16, 0.18, DARK, 0, 0.76, rear + 0.1);
      for (const s of [-1, 1]) b.box(0.21, 0.13, 0.06, "#b92a22", s * 0.92, 0.86, rear + 0.03, { kind: KIND.brake });
    }
    body(b);
    for (const w of wheels) wheel(b, w, tractor);
    const count = h.index.length / 3;
    if (count > max) throw new Error(`${id} ${level}: ${count} > ${max}`);
    await write(
      `${to}/${file}-${level}.glb`,
      new Float32Array(h.at),
      new Float32Array(h.up),
      {
        COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(h.tone), true],
        _PART: ["SCALAR", 1, Uint8Array, new Uint8Array(h.part), false],
      },
      new Uint32Array(h.index),
    );
    console.log(id, level, count);
  }
  list.push({
    id,
    file,
    front,
    rear,
    tall,
    wide,
    long,
    base: axles.at(-1) - axles[0],
    paints: false,
    wheels: wheels.map(({ x, y, z }) => [x, y, z, y]),
    ...(moves && {
      parts: Array.from({ length: Math.max(...Object.keys(moves)) }, (_, k) =>
        wheels[k] ? [wheels[k].z > 0 ? 2 : 1, wheels[k].x, wheels[k].y, wheels[k].z] : (moves[k + 1] ?? null),
      ),
    }),
  });
}
writeFileSync(`${to}/${prefix}.json`, JSON.stringify(list), { flag: "wx" });
