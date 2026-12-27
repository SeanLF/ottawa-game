// @ts-nocheck
import { existsSync, statSync, writeFileSync } from "node:fs";
import { CylinderGeometry, ExtrudeGeometry, Matrix4, Shape } from "three";
import { writer } from "../../tools/models/glb.ts";
import rules from "../old/trams.json" with { type: "json" };
import { builder, IRON, KIND, LEATHER, p3, runners, shell } from "./shapes.ts";
import { SEAT } from "./sitting.ts";
import { io } from "./source.ts";

/** The horse tram after the photograph of car 4 of the Ottawa City Passenger Railway (about 1871, public domain): a closed car with a bench along each side, a platform at each end, a raised strip of small windows along the roof, and two horses at a pole. `node src/people/horsecar.ts <models>`. The car is alike at both ends and its middle is the origin. The pole with its bars, traces and reins is a shape of its own, whose origin lies between the horses; `led` is the same with the reins in the hand of somebody who walks behind. */
const [to] = process.argv.slice(2),
  write = writer(io, true),
  NAME = "horsecar-1",
  { floor: FLOOR, side: SIDE, driver: DRIVER, team: TEAM, apart: APART } = rules.horse.car;
const OAK = "#80592f",
  ASH = "#94713f",
  CREAM = "#cdbf98",
  ROOF = "#55534e",
  BRASS = "#a9823a",
  BULB = "#ffdf9c",
  PANE = "#1c2a30",
  HIDE = "#23180f",
  PAINT = { kind: KIND.paint };
const WHEEL = 0.38,
  BASE = 0.92,
  BODY = 2.3,
  HALF = 3.25,
  WIDE = 1.02,
  SILL = FLOOR + 0.74,
  HEAD = 2.46,
  EAVE = 2.64,
  BAYS = 7,
  RING = [0.1, 1.71, 0.13];
if (existsSync(`${to}/rides/${NAME}.json`))
  throw new Error(`${NAME} is there already and the page may read it: choose a new name here and in trams.ts`);

const sides = (b, make) => {
  for (const s of [1, -1]) make(s);
};
const gear = (b) => {
  for (const [z, part] of [
    [BASE, 1],
    [-BASE, 2],
  ]) {
    sides(b, (s) => {
      b.add(new CylinderGeometry(WHEEL, WHEEL, 0.08, b.fine ? 22 : 10), "#4a4a4c", {
        part,
        m: b.at(s * 0.72, WHEEL, z, 0, 0, Math.PI / 2),
      });
      if (b.fine)
        for (let k = 0; k < 6; k += 1) {
          const a = (k / 6) * Math.PI * 2;
          b.box(0.012, 0.09, 0.09, "#1b1b1d", s * 0.765, WHEEL + Math.cos(a) * 0.21, z + Math.sin(a) * 0.21, { part });
        }
      b.box(0.1, 0.26, 0.24, IRON, s * 0.82, WHEEL + 0.06, z);
    });
    b.box(1.5, 0.08, 0.08, IRON, 0, WHEEL, z);
  }
  sides(b, (s) => {
    b.box(0.07, 0.1, 2.6, IRON, s * 0.82, 0.6, 0);
    b.box(1.5, 0.08, 0.08, OAK, 0, 0.26, s * 1.42);
  });
};
const sled = (b) => {
  runners(b, 0.62, -2.15, -0.35, FLOOR - 0.12, 0, OAK, 0.4);
  runners(b, 0.62, 0.35, 2.15, FLOOR - 0.12, 0, OAK, 0.4);
};
/** The side wall below the windows: it comes in towards the floor, as the old bodies do. */
const wall = (b) =>
  sides(b, (s) => {
    const line = [
        [0.86, FLOOR - 0.1],
        [0.93, FLOOR + 0.16],
        [WIDE, FLOOR + 0.44],
        [WIDE, SILL],
        [WIDE - 0.05, SILL],
        [WIDE - 0.05, FLOOR + 0.46],
        [0.88, FLOOR + 0.18],
        [0.81, FLOOR - 0.1],
      ],
      shape = new Shape();
    line.forEach(([x, y], k) => (k ? shape.lineTo(x, y) : shape.moveTo(x, y)));
    b.add(new ExtrudeGeometry(shape, { depth: BODY * 2, bevelEnabled: false }), "#ffffff", {
      ...PAINT,
      m: new Matrix4().makeScale(s, 1, 1).setPosition(0, 0, -BODY),
    });
    b.box(0.012, 0.022, BODY * 2, CREAM, s * (WIDE + 0.004), FLOOR + 0.47, 0);
    b.box(0.012, 0.022, BODY * 2, CREAM, s * (WIDE + 0.004), SILL - 0.08, 0);
    b.box(0.09, 0.045, BODY * 2 + 0.02, OAK, s * (WIDE - 0.01), SILL + 0.012, 0);
    b.box(0.055, EAVE - HEAD, BODY * 2, "#ffffff", s * (WIDE - 0.02), (EAVE + HEAD) / 2, 0, PAINT);
    b.box(0.012, 0.022, BODY * 2, CREAM, s * (WIDE + 0.012), HEAD + 0.02, 0);
    for (let k = 0; k <= BAYS; k += 1)
      b.box(
        0.05,
        HEAD - SILL,
        k % BAYS ? 0.07 : 0.11,
        "#ffffff",
        s * (WIDE - 0.02),
        (HEAD + SILL) / 2,
        ((k / BAYS) * 2 - 1) * (BODY - 0.05),
        PAINT,
      );
    const wide = (BODY * 2 - 0.1) / BAYS;
    for (let k = 0; k < BAYS; k += 1) {
      const z = (k + 0.5 - BAYS / 2) * wide;
      b.box(0.03, 0.05, wide - 0.06, OAK, s * (WIDE - 0.025), SILL + 0.42, z);
      if (k === 1 || k === 4) {
        if (b.fine)
          for (let q = 0; q < 6; q += 1)
            b.box(0.02, 0.012, wide - 0.08, "#6d5130", s * (WIDE - 0.03), HEAD - 0.05 - q * 0.075, z, { rx: 0 });
        else b.box(0.015, 0.44, wide - 0.08, "#6d5130", s * (WIDE - 0.03), HEAD - 0.24, z);
      }
    }
    b.box(0.4, 0.045, BODY * 2 - 0.1, OAK, s * (SIDE + 0.02), FLOOR + SEAT - 0.025, 0);
    b.box(0.03, SEAT - 0.04, BODY * 2 - 0.1, OAK, s * (SIDE - 0.12), FLOOR + SEAT / 2 - 0.02, 0);
    b.box(0.03, 0.28, BODY * 2 - 0.1, OAK, s * (WIDE - 0.08), FLOOR + SEAT + 0.17, 0);
  });
const ends = (b) =>
  sides(b, (s) => {
    sides(b, (x) => {
      b.box(0.6, SILL - FLOOR, 0.05, "#ffffff", x * 0.66, (SILL + FLOOR) / 2, s * BODY, PAINT);
      b.box(0.09, EAVE - SILL, 0.05, "#ffffff", x * 0.4, (EAVE + SILL) / 2, s * BODY, PAINT);
      b.box(0.09, EAVE - SILL, 0.05, "#ffffff", x * 0.93, (EAVE + SILL) / 2, s * BODY, PAINT);
      b.box(0.46, HEAD - SILL, 0.012, PANE, x * 0.67, (HEAD + SILL) / 2, s * BODY, { kind: KIND.glass });
      b.tube([p3(x * 0.8, FLOOR - 0.05, s * (HALF - 0.36)), p3(x * 0.8, EAVE - 0.1, s * (HALF - 0.36))], 0.02, IRON, {
        sides: 6,
      });
      b.box(0.34, 0.035, 0.52, OAK, x * 0.98, 0.42, s * (BODY + 0.36));
      sides(b, (z) => b.box(0.03, 0.4, 0.03, IRON, x * 0.9, 0.6, s * (BODY + 0.36) + z * 0.22));
      b.tube(
        [
          p3(x * 0.9, FLOOR + 0.1, s * (BODY + 0.06)),
          p3(x * 0.95, FLOOR + 0.6, s * (BODY + 0.07)),
          p3(x * 0.9, FLOOR + 1.1, s * (BODY + 0.06)),
        ],
        0.013,
        BRASS,
        { sides: 5 },
      );
    });
    b.box(1.94, EAVE - HEAD + 0.1, 0.05, "#ffffff", 0, (EAVE + HEAD) / 2 - 0.03, s * BODY, PAINT);
    b.box(1.72, 0.07, HALF - BODY - 0.14, OAK, 0, FLOOR - 0.035, (s * (BODY + HALF - 0.14)) / 2);
    const turn = b.fine ? 12 : 6,
      front = (y) =>
        Array.from({ length: turn + 1 }, (_, k) => {
          const a = ((k / turn) * 2 - 1) * 1.25;
          return p3(Math.sin(a) * 0.88, y, s * (HALF - 0.62 + Math.cos(a) * 0.62));
        });
    shell(b, [front(FLOOR - 0.14), front(FLOOR + 0.92)], "#ffffff", PAINT, 0.02);
    b.tube(front(FLOOR + 0.93), 0.018, BRASS);
    b.tube(front(FLOOR - 0.13), 0.028, IRON);
    b.tube([p3(-0.42, FLOOR, s * (HALF - 0.22)), p3(-0.42, FLOOR + 1.12, s * (HALF - 0.22))], 0.02, IRON, { sides: 6 });
    b.box(0.2, 0.028, 0.028, BRASS, -0.34, FLOOR + 1.13, s * (HALF - 0.22));
    b.box(0.14, 0.18, 0.12, BRASS, 0, EAVE - 0.16, s * (BODY + 0.1));
    b.box(0.1, 0.12, 0.13, BULB, 0, EAVE - 0.16, s * (BODY + 0.102), { kind: KIND.lamp });
  });
const above = (b) => {
  const n = b.fine ? 11 : 5,
    across = (half, y, rise, z) =>
      Array.from({ length: n }, (_, k) => {
        const t = (k / (n - 1)) * 2 - 1;
        return p3(t * half, y + rise * (1 - t * t), z);
      });
  const hood = [
    [HALF + 0.06, 0.62, EAVE - 0.16, 0.1],
    [HALF - 0.18, 0.92, EAVE - 0.06, 0.14],
    [BODY + 0.35, 1.06, EAVE, 0.17],
    [BODY, WIDE + 0.08, EAVE + 0.01, 0.18],
  ];
  shell(
    b,
    [
      ...[...hood]
        .reverse()
        .map(([z, half, y, rise]) => across(half, y, rise, -z))
        .reverse(),
      ...[...hood].reverse().map(([z, half, y, rise]) => across(half, y, rise, z)),
    ],
    ROOF,
    {},
    0.035,
  );
  sides(b, (s) => {
    b.box(0.03, 0.22, 3.5, "#ffffff", s * 0.44, EAVE + 0.25, 0, PAINT);
    for (let k = 0; k < 6; k += 1)
      b.box(0.012, 0.11, 0.46, BULB, s * 0.457, EAVE + 0.26, (k - 2.5) * 0.57, { kind: KIND.lamp });
    b.box(0.88, 0.22, 0.03, "#ffffff", 0, EAVE + 0.25, s * 1.75, PAINT);
  });
  shell(
    b,
    [-1.9, 1.9].map((z) => across(0.54, EAVE + 0.37, 0.07, z)),
    ROOF,
    {},
    0.03,
  );
  b.box(0.1, 0.14, 0.1, BRASS, 0, EAVE + 0.02, 0);
  b.box(0.12, 0.08, 0.12, BULB, 0, EAVE - 0.06, 0, { kind: KIND.lamp });
};
const car = (under) => (b) => {
  b.box(1.7, 0.07, BODY * 2, OAK, 0, FLOOR - 0.035, 0);
  under(b);
  wall(b);
  ends(b);
  above(b);
};
/** What lies between the horses and the car. */
const yoke = (hand) => (b) => {
  const back = -1.66;
  b.tube([p3(0, 0.62, HALF - TEAM - 0.02), p3(0, 0.8, -0.6), p3(0, 1.02, 0.98)], 0.036, ASH);
  b.box(1.16, 0.07, 0.06, ASH, 0, 0.66, back - 0.16);
  b.tube([p3(-0.56, 1.0, 0.96), p3(0.56, 1.0, 0.96)], 0.026, ASH, { sides: 7 });
  sides(b, (s) => {
    b.box(0.66, 0.05, 0.05, ASH, s * APART, 0.68, back);
    b.tube([p3(s * APART, 1.0, 0.96), p3(s * APART, 1.14, 0.72)], 0.012, HIDE, { sides: 5 });
    sides(b, (x) => {
      b.tube(
        [
          p3(s * APART + x * 0.32, 0.69, back),
          p3(s * APART + x * 0.36, 0.86, -0.7),
          p3(s * APART + x * 0.33, 1.1, 0.52),
        ],
        0.014,
        LEATHER,
      );
      if (!b.fine) return;
      const from = p3(s * 0.03 + x * 0.02, ...hand),
        end = p3(s * APART + x * RING[0], RING[1], RING[2]);
      b.tube(
        Array.from({ length: 5 }, (_, k) =>
          from
            .clone()
            .lerp(end, k / 4)
            .add(p3(0, -0.09 * Math.sin((Math.PI * k) / 4), 0)),
        ),
        0.0065,
        HIDE,
      );
    });
  });
};
const list = [],
  shapes = {
    horsecar: car(gear),
    "horsecar-snow": car(sled),
    yoke: yoke([FLOOR + 1.12, DRIVER + 0.36 - TEAM]),
    "yoke-led": yoke([1.12, -2.45]),
  };
for (const [id, make] of Object.entries(shapes)) {
  const told = [],
    whole = id.startsWith("horsecar");
  for (const level of ["near", "far"]) {
    const b = builder(level === "near"),
      path = `${to}/rides/${id}-1-${level}.glb`;
    make(b);
    const { at, up, tone, part, index } = b.h,
      tris = await write(
        path,
        new Float32Array(at),
        new Float32Array(up),
        {
          COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(tone), true],
          _PART: ["SCALAR", 1, Uint8Array, new Uint8Array(part), false],
        },
        new Uint32Array(index),
      );
    told.push(`${level} ${tris} tris ${(statSync(path).size / 1e3).toFixed(0)} KB`);
  }
  list.push({
    id,
    file: `${id}-1`,
    paints: whole,
    long: whole ? HALF * 2 + 0.12 : 3.4,
    wide: whole ? 2.14 : 1.6,
    tall: whole ? EAVE + 0.44 : 1.9,
    front: whole ? HALF + 0.06 : 1.1,
    rear: whole ? -HALF - 0.06 : HALF - TEAM,
    base: BASE * 2,
    parts: [
      [1, 0, WHEEL, BASE],
      [1, 0, WHEEL, -BASE],
    ],
  });
  console.log(id, told.join("; "));
}
writeFileSync(`${to}/rides/${NAME}.json`, JSON.stringify(list));
