import { existsSync, statSync, writeFileSync } from "node:fs";
import { type ColorRepresentation, CylinderGeometry, ExtrudeGeometry, Matrix4, Shape, Vector2 } from "three";
import { writer } from "../../../tools/models/glb.ts";
import wires from "../../place/buildings/old-town/tram.json" with { type: "json" };
import rules from "../../place/buildings/old-town/trams.json" with { type: "json" };
import { io } from "./gltf-source.ts";
import { type AddOptions, type Builder, builder, KIND, LEATHER, p3 } from "./shapes.ts";
import { SEAT } from "./sitting.ts";

const [to] = process.argv.slice(2),
  write = writer(io, true),
  NAME = "tram-1",
  { floor: FLOOR, pitch: PITCH, benches: BENCHES, motorman: STAND } = rules.electric.car;
const IRON = "#26272a",
  OAK = "#8a6238",
  CREAM = "#dccfa9",
  ROOF = "#4b4a47",
  BRASS = "#a9823a",
  BULB = "#ffe2a8",
  PANE = "#1c2a30",
  PAINT = { kind: KIND.paint },
  WHEEL = 0.38,
  BASE = 0.95,
  HALF = 4.15,
  WIDE = 1.06,
  EAVE = 2.98;
if (existsSync(`${to}/rides/${NAME}.json`))
  throw new Error(`${NAME} is there already and the page may read it: choose a new name here and in trams.ts`);
const rounded = (
  b: Builder,
  half: number,
  y0: number,
  y1: number,
  r: number,
  z: number,
  thick: number,
  colour: ColorRepresentation,
  o: AddOptions = {},
) => {
  const s = new Shape([
    new Vector2(-half, y0),
    new Vector2(half, y0),
    new Vector2(half, y1 - r),
    new Vector2(half - r * 0.3, y1 - r * 0.3),
    new Vector2(half - r, y1),
    new Vector2(-half + r, y1),
    new Vector2(-half + r * 0.3, y1 - r * 0.3),
    new Vector2(-half, y1 - r),
  ]);
  b.add(new ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }), colour, {
    ...o,
    m: new Matrix4().makeTranslation(0, 0, z - thick / 2),
  });
};
const under = (b: Builder) => {
  for (const [z, part] of [
    [BASE, 1],
    [-BASE, 2],
  ]) {
    for (const s of [1, -1]) {
      b.add(new CylinderGeometry(WHEEL, WHEEL, 0.09, b.fine ? 22 : 10), "#4a4a4c", {
        part,
        m: b.at(s * 0.72, WHEEL, z, 0, 0, Math.PI / 2),
      });
      if (b.fine)
        for (let k = 0; k < 6; k += 1) {
          const a = (k / 6) * Math.PI * 2;
          b.box(0.012, 0.09, 0.09, "#1b1b1d", s * 0.77, WHEEL + Math.cos(a) * 0.21, z + Math.sin(a) * 0.21, { part });
        }
      b.box(0.1, 0.18, 0.22, IRON, s * 0.84, WHEEL, z);
    }
    b.box(1.5, 0.09, 0.09, IRON, 0, WHEEL, z);
  }
  for (const s of [1, -1]) {
    b.box(0.08, 0.14, 2.9, IRON, s * 0.86, 0.5, 0);
    b.box(1.7, 0.1, 0.1, IRON, 0, 0.5, s * 1.45);
    b.box(1.5, 0.05, 0.05, IRON, 0, 0.17, s * 3.3);
    for (const x of [-0.7, 0.7]) b.box(0.04, 0.55, 0.04, IRON, x, 0.44, s * 3.3);
  }
  b.box(1.0, 0.3, 1.0, "#1d1d1f", 0, 0.52, 0);
};
const ends = (b: Builder) => {
  for (const s of [1, -1]) {
    rounded(b, 0.98, FLOOR - 0.24, FLOOR + 0.98, 0.1, s * (HALF - 0.03), 0.05, "#ffffff", PAINT);
    b.box(2.0, 0.045, 0.09, OAK, 0, FLOOR + 1.0, s * (HALF - 0.03));
    b.add(new CylinderGeometry(0.13, 0.13, 0.12, b.fine ? 16 : 8), BRASS, {
      m: b.at(0, FLOOR + 0.6, s * (HALF + 0.05), Math.PI / 2),
    });
    b.add(new CylinderGeometry(0.105, 0.105, 0.02, b.fine ? 16 : 8), BULB, {
      kind: KIND.lamp,
      m: b.at(0, FLOOR + 0.6, s * (HALF + 0.115), Math.PI / 2),
    });
    b.add(new CylinderGeometry(0.13, 0.15, 0.92, b.fine ? 12 : 6), "#1e1f21", {
      m: b.at(0.28, FLOOR + 0.46, s * (STAND + 0.42)),
    });
    b.add(new CylinderGeometry(0.135, 0.135, 0.03, b.fine ? 12 : 6), BRASS, {
      m: b.at(0.28, FLOOR + 0.935, s * (STAND + 0.42)),
    });
    b.box(0.03, 0.03, 0.22, BRASS, 0.28, FLOOR + 0.98, s * (STAND + 0.34));
    b.tube([p3(-0.34, FLOOR, s * (STAND + 0.46)), p3(-0.34, FLOOR + 1.0, s * (STAND + 0.46))], 0.022, IRON, {
      sides: 6,
    });
    b.box(0.26, 0.03, 0.03, BRASS, -0.28, FLOOR + 1.02, s * (STAND + 0.46));
    for (const x of [1, -1]) {
      b.tube(
        [p3(x * 0.97, FLOOR - 0.1, s * (HALF - 0.05)), p3(x * 0.97, EAVE, s * (HALF - 0.05))],
        0.028,
        b.fine ? BRASS : OAK,
        { sides: 6 },
      );
      b.box(0.34, 0.04, 0.62, OAK, x * 1.05, 0.44, s * 3.42);
      b.box(0.03, 0.4, 0.5, IRON, x * 1.0, 0.62, s * 3.42);
    }
  }
};
const above = (b: Builder, lights: boolean) => {
  const deck = (
    half: number,
    y: number,
    rise: number,
    z0: number,
    z1: number,
    colour: ColorRepresentation,
    thick: number,
  ) => {
    const n = b.fine ? 8 : 4,
      top = Array.from({ length: n + 1 }, (_, k) => {
        const t = (k / n) * 2 - 1;
        return new Vector2(t * half, y + rise * (1 - t * t));
      }),
      low = [...top].reverse().map((p) => new Vector2(p.x, p.y - thick));
    b.add(new ExtrudeGeometry(new Shape([...low, ...top]), { depth: z1 - z0, bevelEnabled: false }), colour, {
      m: new Matrix4().makeTranslation(0, 0, z0),
    });
  };
  deck(WIDE + 0.12, EAVE, 0.1, -HALF - 0.12, HALF + 0.12, ROOF, 0.05);
  for (const s of [1, -1]) {
    b.box(0.035, 0.22, HALF * 2 + 0.1, "#ffffff", s * (WIDE + 0.03), EAVE - 0.13, 0, PAINT);
    if (b.fine) b.box(0.006, 0.02, HALF * 2, BRASS, s * (WIDE + 0.05), EAVE - 0.21, 0);
    b.box(WIDE * 2, 0.2, 0.035, "#ffffff", 0, EAVE - 0.12, s * (HALF + 0.03), PAINT);
    b.box(0.04, 0.24, 5.9, CREAM, s * 0.6, EAVE + 0.19, 0);
    if (b.fine)
      for (let k = 0; k < 8; k += 1)
        b.box(0.012, 0.13, 0.56, lights ? BULB : PANE, s * 0.622, EAVE + 0.2, (k - 3.5) * 0.72, {
          kind: lights ? KIND.lamp : KIND.plain,
        });
    b.box(1.2, 0.24, 0.04, CREAM, 0, EAVE + 0.19, s * 2.95);
  }
  deck(0.7, EAVE + 0.32, 0.07, -3.12, 3.12, ROOF, 0.04);
  b.box(0.34, 0.12, 0.9, IRON, 0, EAVE + 0.43, 0.1);
  b.box(0.16, 0.16, 0.24, IRON, 0, EAVE + 0.54, 0.3);
  const foot = p3(0, EAVE + 0.6, 0.3),
    tip = p3(0, wires.wire - 0.05, -3.6);
  b.tube([foot, tip], 0.026, "#3a3a3c", { sides: 6, thin: 0.016 });
  b.add(new CylinderGeometry(0.06, 0.06, 0.035, b.fine ? 12 : 6), BRASS, {
    m: b.at(tip.x, tip.y, tip.z, 0, 0, Math.PI / 2),
  });
  if (b.fine)
    b.tube([tip.clone().add(p3(0, -0.05, 0.02)), p3(0, 3.7, -4.3), p3(0, FLOOR + 1.0, -HALF - 0.06)], 0.006, "#6b5a3a");
};
const open = (b: Builder) => {
  b.box(2.04, 0.11, HALF * 2, OAK, 0, FLOOR - 0.055, 0);
  for (const s of [1, -1]) {
    b.box(0.05, 0.22, 6.0, "#ffffff", s * 1.03, FLOOR - 0.1, 0, PAINT);
    b.box(0.3, 0.04, 5.8, OAK, s * 1.21, 0.44, 0);
    for (const z of [-2.6, -0.9, 0.9, 2.6]) b.box(0.24, 0.05, 0.05, IRON, s * 1.15, 0.4, z);
  }
  for (let k = 0; k < BENCHES; k += 1) {
    const z = (k - (BENCHES - 1) / 2) * PITCH,
      top = FLOOR + SEAT;
    if (b.fine) for (const d of [-0.155, -0.05, 0.055, 0.16]) b.box(1.94, 0.035, 0.085, OAK, 0, top - 0.02, z + d);
    else b.box(1.94, 0.035, 0.42, OAK, 0, top - 0.02, z);
    for (const y of [0.24, 0.4]) b.box(1.94, 0.09, 0.025, OAK, 0, top + y, z - 0.24);
    for (const s of [1, -1]) {
      b.box(0.04, SEAT + 0.12, 0.44, "#ffffff", s * 0.99, FLOOR + SEAT / 2 + 0.06, z, PAINT);
      b.box(0.055, EAVE - FLOOR - 0.12, 0.055, CREAM, s * 1.0, (EAVE + FLOOR) / 2 - 0.06, z - 0.24);
      if (b.fine)
        b.tube(
          [
            p3(s * 1.045, top + 0.2, z - 0.24),
            p3(s * 1.075, top + 0.45, z - 0.24),
            p3(s * 1.045, top + 0.75, z - 0.24),
          ],
          0.011,
          BRASS,
        );
    }
  }
  for (const s of [1, -1])
    b.box(
      0.055,
      EAVE - FLOOR - 0.12,
      0.055,
      CREAM,
      s * 1.0,
      (EAVE + FLOOR) / 2 - 0.06,
      ((BENCHES + 1) / 2) * PITCH - 0.24,
    );
  for (let k = -2; k <= 2; k += 1)
    b.add(new CylinderGeometry(0.035, 0.05, 0.09, b.fine ? 8 : 5), BULB, {
      kind: KIND.lamp,
      m: b.at(0, EAVE - 0.02, k * 1.45),
    });
};
const closed = (b: Builder) => {
  const LONG = 2.95,
    SILL = FLOOR + 0.74,
    HEAD = EAVE - 0.3,
    BAYS = 7;
  b.box(2.04, 0.11, HALF * 2, OAK, 0, FLOOR - 0.055, 0);
  for (const s of [1, -1]) {
    b.box(0.06, SILL - FLOOR + 0.24, LONG * 2, "#ffffff", s * WIDE, (SILL + FLOOR) / 2 - 0.12, 0, PAINT);
    b.box(0.012, 0.05, LONG * 2, CREAM, s * (WIDE + 0.034), SILL - 0.2, 0);
    b.box(0.09, 0.05, LONG * 2, OAK, s * WIDE, SILL + 0.01, 0);
    b.box(0.06, 0.12, LONG * 2, CREAM, s * WIDE, HEAD + 0.05, 0);
    for (let k = 0; k <= BAYS; k += 1)
      b.box(0.07, HEAD - SILL, 0.1, CREAM, s * WIDE, (HEAD + SILL) / 2, ((k / BAYS) * 2 - 1) * (LONG - 0.05));
    for (let k = 0; k < BAYS; k += 1) {
      const z = (((k + 0.5) / BAYS) * 2 - 1) * (LONG - 0.05),
        wide = (LONG * 2) / BAYS - 0.1;
      b.box(0.02, HEAD - SILL - 0.1, wide, PANE, s * (WIDE - 0.02), (HEAD + SILL) / 2 - 0.05, z, { kind: KIND.glass });
      b.box(0.02, 0.1, wide, "#6a5a3c", s * (WIDE - 0.02), HEAD - 0.05, z);
      b.box(0.024, 0.045, wide * 0.55, BULB, s * (WIDE - 0.02), HEAD - 0.05, z, { kind: KIND.lamp });
    }
    b.box(2.0, EAVE - FLOOR - 0.1, 0.05, CREAM, 0, (EAVE + FLOOR) / 2 - 0.05, s * LONG);
    b.box(0.68, 1.86, 0.02, "#ffffff", 0, FLOOR + 0.95, s * (LONG + 0.03), PAINT);
    b.box(0.46, 0.72, 0.012, PANE, 0, FLOOR + 1.35, s * (LONG + 0.045), { kind: KIND.glass });
    for (const x of [-0.68, 0.68])
      b.box(0.42, 0.72, 0.012, PANE, x, FLOOR + 1.35, s * (LONG + 0.03), { kind: KIND.glass });
  }
  b.box(0.1, 0.75, 0.1, LEATHER, 0.62, EAVE + 0.62, 1.6);
};
const list: Record<string, unknown>[] = [],
  parts = [
    [1, 0, WHEEL, BASE],
    [1, 0, WHEEL, -BASE],
  ];
const bodies: [string, (b: Builder) => void][] = [
  ["tram", open],
  ["tram-snow", closed],
];
for (const [id, body] of bodies) {
  const told = [];
  for (const level of ["near", "far"]) {
    const b = builder(level === "near"),
      path = `${to}/rides/${id}-1-${level}.glb`;
    under(b);
    ends(b);
    body(b);
    above(b, id !== "tram");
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
    paints: true,
    long: HALF * 2 + 0.24,
    wide: 2.24,
    tall: EAVE + 0.5,
    front: HALF + 0.12,
    rear: -HALF - 0.12,
    base: BASE * 2,
    parts,
  });
  console.log(id, told.join("; "));
}
writeFileSync(`${to}/rides/${NAME}.json`, JSON.stringify(list));
