import { existsSync, statSync, writeFileSync } from "node:fs";
import {
  type ColorRepresentation,
  CylinderGeometry,
  LatheGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import { writer } from "../../../tools/models/glb.ts";
import { chanceMod } from "../../base/core/hash-noise.ts";
import { REINS } from "./coachman-animations.ts";
import { io } from "./gltf-source.ts";
import { type AddOptions, type Builder, builder, IRON, KIND, LEATHER, p3, prism, runners, shell } from "./shapes.ts";
import { SEAT } from "./sitting.ts";

const [to] = process.argv.slice(2),
  write = writer(io, true),
  NAME = "drawn-1",
  ASH = "#94713f",
  PINE = "#b08a55",
  PLANK = "#8b6a42",
  BLACK = "#14120f",
  BRASS = "#a9823a",
  CREAM = "#d8cdb0",
  HIDE = "#23180f",
  MAROON = "#54201a",
  PAINT = { kind: KIND.paint },
  NOSE = 1.9,
  RING = [0.1, 1.71, 0.13],
  TIP = [0.44, 1.12, 0.72];
const PART = { hind: 1, fore: 2, turns: 3, shafts: 4, reins: 5 };
if (existsSync(`${to}/rides/${NAME}.json`))
  throw new Error(`${NAME} is there already and the page may read it: choose a new name here and in the traffic`);

const ring = (
  b: Builder,
  x: number,
  r: number,
  z: number,
  r0: number,
  r1: number,
  half: number,
  colour: ColorRepresentation,
  o: AddOptions,
  n: number,
) => {
  for (const line of [
    [
      [r1, -half],
      [r1, half],
    ],
    [
      [r1, half],
      [r0, half],
    ],
    [
      [r0, half],
      [r0, -half],
    ],
    [
      [r0, -half],
      [r1, -half],
    ],
  ])
    b.add(
      new LatheGeometry(
        line.map(([a, c]) => new Vector2(a, c)),
        n,
      ),
      colour,
      { ...o, m: b.at(x, r, z, 0, 0, -Math.PI / 2) },
    );
};
interface WheelOptions {
  spokes?: number;
  thick?: number;
}
const wheel = (
  b: Builder,
  x: number,
  r: number,
  z: number,
  part: number,
  colour: ColorRepresentation,
  { spokes = 12, thick = 0.028 }: WheelOptions = {},
) => {
  const o = { part },
    n = b.fine ? 30 : 14,
    count = b.fine ? spokes : 6,
    felloe = r - 0.014;
  if (b.fine) ring(b, x, r, z, felloe, r, thick, IRON, o, n);
  ring(b, x, r, z, r - 0.075, b.fine ? felloe : r, thick * 0.92, colour, o, n);
  b.tube([p3(x - 0.11, r, z), p3(x + 0.11, r, z)], 0.072, colour, { ...o, sides: 10 });
  b.tube([p3(x + Math.sign(x) * 0.1, r, z), p3(x + Math.sign(x) * 0.15, r, z)], 0.042, IRON, { ...o, sides: 8 });
  for (let k = 0; k < count; k += 1) {
    const a = (k / count) * Math.PI * 2,
      c = Math.cos(a),
      s = Math.sin(a);
    b.tube(
      [p3(x, r + c * 0.05, z + s * 0.05), p3(x, r + c * (r - 0.06), z + s * (r - 0.06))],
      b.fine ? 0.021 : 0.026,
      colour,
      { ...o, thin: 0.015, sides: 6 },
    );
  }
};
const roof = (
  b: Builder,
  wide: number,
  y: number,
  rise: number,
  z0: number,
  z1: number,
  colour: ColorRepresentation,
  o: AddOptions = {},
) => {
  const n = b.fine ? 9 : 5;
  shell(
    b,
    [z0, z1].map((z) =>
      Array.from({ length: n }, (_, k) => {
        const s = (k / (n - 1)) * 2 - 1;
        return p3(s * wide, y + rise * (1 - s * s), z);
      }),
    ),
    colour,
    o,
    0.03,
  );
};
const lamp = (b: Builder, x: number, y: number, z: number) => {
  b.box(0.1, 0.15, 0.1, BRASS, x, y, z);
  b.box(0.105, 0.09, 0.07, "#ffe9b8", x + Math.sign(x) * 0.004, y + 0.01, z, { kind: KIND.lamp });
  b.box(0.07, 0.09, 0.104, "#ffe9b8", x, y + 0.01, z + 0.002, { kind: KIND.lamp });
  b.tube([p3(x, y + 0.07, z), p3(x, y + 0.13, z)], 0.035, BRASS, { sides: 6, thin: 0.018 });
};
const spring = (b: Builder, x: number, y: number, z: number, part: number) =>
  b.add(new TorusGeometry(0.3, 0.022, b.fine ? 5 : 3, b.fine ? 20 : 8), IRON, {
    part,
    m: b.at(x, y, z, 0, Math.PI / 2, 0, [1, 0.3, 1]),
  });
interface ShaftOptions {
  hinge: number[];
  horse: number;
  part: number;
  thick?: number;
  colour?: ColorRepresentation;
  apart?: number;
}
const shafts = (
  b: Builder,
  { hinge: [y, z], horse, part, thick = 0.028, colour = ASH, apart = 0.46 }: ShaftOptions,
) => {
  const o = { part, sides: 7 };
  for (const s of [1, -1])
    b.tube(
      [
        p3(s * (apart - 0.04), y, z),
        p3(s * apart, y + (1.02 - y) * 0.45, z + (horse - 0.9 - z) * 0.5),
        p3(s * (apart + 0.01), 0.99, horse - 0.75),
        p3(s * (apart + 0.01), 1.08, horse),
        p3(s * TIP[0], TIP[1], horse + TIP[2]),
      ],
      thick,
      colour,
      o,
    );
  b.box(apart * 2, 0.07, 0.07, colour, 0, y, z, { part });
  b.tube([p3(-0.4, y + (0.98 - y) * 0.5, horse - 1.62), p3(0.4, y + (0.98 - y) * 0.5, horse - 1.62)], 0.026, colour, o);
};
const reins = (b: Builder, [y, z]: number[], x: number, horse: number) => {
  if (!b.fine) return;
  for (const s of [1, -1]) {
    const from = p3(x + s * REINS[0], y + REINS[1], z + REINS[2]),
      end = p3(s * RING[0], RING[1], horse + RING[2]);
    b.tube(
      Array.from({ length: 5 }, (_, k) =>
        from
          .clone()
          .lerp(end, k / 4)
          .add(p3(0, -0.09 * Math.sin((Math.PI * k) / 4), 0)),
      ),
      0.0065,
      HIDE,
      { part: PART.reins },
    );
  }
};
const can = (b: Builder, x: number, y: number, z: number) => {
  b.add(new CylinderGeometry(0.15, 0.17, 0.46, b.fine ? 14 : 7), "#9aa1a4", { m: b.at(x, y + 0.23, z) });
  b.add(new CylinderGeometry(0.09, 0.15, 0.1, b.fine ? 14 : 7), "#9aa1a4", { m: b.at(x, y + 0.51, z) });
  b.add(new CylinderGeometry(0.11, 0.1, 0.06, b.fine ? 14 : 7), "#868d90", { m: b.at(x, y + 0.59, z) });
};
const sack = (b: Builder, x: number, y: number, z: number, turn: number) =>
  b.add(new SphereGeometry(0.24, b.fine ? 10 : 6, b.fine ? 7 : 4), "#b39c71", {
    m: b.at(x, y + 0.15, z, 0, turn, 0, [1.35, 0.66, 0.9]),
  });

interface CarriageKind {
  horse: number;
  pin: number | null;
  seat: [number, number];
  at: number[];
  rear: number;
  wide: number;
  tall: number;
  pace: number;
  sinks: number;
  wheels: number[];
  alone?: number;
  body: (b: Builder) => void;
  gear: (b: Builder, snow: boolean, own: CarriageKind) => void;
}
const pinOf = (own: CarriageKind): number => {
  if (own.pin === null) throw new Error("carriage has no pin");
  return own.pin;
};
const NON_SNOW: Record<string, [number, number]> = {
    cart: [0.86, 0.98],
    dray: [0.52, 2.22],
    delivery: [0.5, 1.67],
    buggy: [0.52, 1.4],
    cab: [0.48, 1.72],
  },
  KINDS: Record<string, CarriageKind> = {
    cart: {
      horse: 2.6,
      pin: null,
      seat: [0.95, 0.45],
      at: [0],
      rear: -1.0,
      wide: 1.7,
      tall: 2.3,
      pace: 1,
      sinks: 0.44,
      wheels: [0.68],
      body: (b: Builder) => {
        b.box(1.32, 0.06, 1.98, PLANK, 0, 0.92, 0.02);
        for (const s of [1, -1]) {
          for (const [y, h] of b.fine
            ? [
                [1.06, 0.17],
                [1.25, 0.17],
              ]
            : [[1.155, 0.36]])
            b.box(0.035, h, 1.98, "#ffffff", s * 0.665, y, 0.02, PAINT);
          for (const z of [-0.85, 0.02, 0.9]) b.box(0.05, 0.52, 0.06, PLANK, s * 0.7, 1.1, z);
          b.box(0.08, 0.2, 0.12, PLANK, s * 0.46, 0.8, 0);
        }
        b.box(1.3, 0.38, 0.035, "#ffffff", 0, 1.13, 0.99, PAINT);
        b.box(1.3, 0.34, 0.035, "#ffffff", 0, 1.11, -0.95, PAINT);
        b.box(1.36, 0.045, 0.36, PLANK, 0, 0.95 + SEAT - 0.03, 0.45);
        for (const [x, z] of [
          [-0.42, -0.25],
          [-0.05, -0.3],
          [-0.4, -0.66],
        ])
          can(b, x, 0.95, z);
        sack(b, 0.36, 0.95, -0.62, 0.4);
        sack(b, 0.32, 0.95, -0.16, -0.7);
        if (b.fine) sack(b, 0.33, 1.22, -0.42, 1.1);
      },
      gear: (b: Builder, snow: boolean, own: CarriageKind) => {
        if (snow) {
          runners(b, 0.52, -0.85, 1.15, 0.45, 0, PLANK);
          shafts(b, { hinge: [0.36, 1.12], horse: own.horse, part: PART.shafts });
          return;
        }
        for (const s of [1, -1]) wheel(b, s * 0.8, 0.68, 0, PART.hind, PINE, { thick: 0.034, spokes: 14 });
        b.box(1.5, 0.085, 0.085, IRON, 0, 0.68, 0);
        shafts(b, { hinge: [0.86, 0.98], horse: own.horse, part: 0, thick: 0.032 });
      },
    },
    dray: {
      horse: 4.15,
      pin: 2.1,
      seat: [1.06, 2.06],
      at: [0],
      rear: -1.1,
      wide: 1.75,
      tall: 2.4,
      pace: 0.62,
      sinks: 0.42,
      wheels: [0.6, 0.46],
      body: (b: Builder) => {
        b.box(1.5, 0.06, 3.3, PLANK, 0, 1.0, 0.8);
        for (const s of [1, -1]) {
          b.box(0.1, 0.13, 3.1, PLANK, s * 0.4, 0.905, 0.8);
          b.box(0.05, 0.11, 3.32, "#ffffff", s * 0.765, 0.99, 0.8, PAINT);
          for (const z of [-0.6, 0.55, 1.6]) b.box(0.06, 0.62, 0.07, PLANK, s * 0.735, 1.32, z);
        }
        const jog = (k: number) => chanceMod(k) * 0.12;
        if (b.fine)
          for (let y = 0; y < 5; y += 1)
            for (let k = 0; k < 5; k += 1)
              b.box(
                0.262,
                0.056,
                2.75,
                ["#c39a5f", "#cda671", "#b98f55", "#d1ae7c"][(y * 3 + k * 5) % 4],
                (k - 2) * 0.27,
                1.062 + y * 0.062,
                0.32 + jog(y * 7 + k),
              );
        else b.box(1.34, 0.31, 2.78, "#c49d64", 0, 1.187, 0.32);
        b.box(1.2, 0.4, 0.3, "#ffffff", 0, 1.23, 2.0, PAINT);
        b.box(1.24, 0.05, 0.42, PLANK, 0, 1.06 + SEAT - 0.03, 2.06);
        b.box(1.24, 0.24, 0.035, PLANK, 0, 1.66, 1.86);
        b.box(1.3, 0.04, 0.5, PLANK, 0, 1.05, 2.6, { rx: -0.28 });
      },
      gear: (b: Builder, snow: boolean, own: CarriageKind) => {
        const { horse } = own,
          pin = pinOf(own);
        if (snow) {
          runners(b, 0.55, -0.75, 0.55, 0.5, 0, PLANK);
          runners(b, 0.55, pin - 0.6, pin + 0.45, 0.5, PART.turns, PLANK);
          shafts(b, { hinge: [0.34, pin + 0.2], horse, part: PART.shafts, thick: 0.034 });
          return;
        }
        for (const s of [1, -1]) {
          wheel(b, s * 0.8, 0.6, 0, PART.hind, "#8d3a22", { thick: 0.04, spokes: 14 });
          wheel(b, s * 0.72, 0.46, pin, PART.fore, "#8d3a22", { thick: 0.04 });
        }
        b.box(1.5, 0.11, 0.11, PLANK, 0, 0.6, 0);
        b.box(0.9, 0.26, 0.13, PLANK, 0, 0.76, 0);
        b.box(1.34, 0.11, 0.11, PLANK, 0, 0.46, pin, { part: PART.turns });
        b.box(0.8, 0.3, 0.13, PLANK, 0, 0.66, pin, { part: PART.turns });
        b.add(new CylinderGeometry(0.36, 0.36, 0.035, b.fine ? 20 : 8), IRON, {
          part: PART.turns,
          m: b.at(0, 0.825, pin),
        });
        b.tube([p3(0, 0.6, 0), p3(0, 0.56, pin)], 0.04, PLANK, { sides: 6 });
        shafts(b, { hinge: [0.52, pin + 0.12], horse, part: PART.shafts, thick: 0.034 });
      },
    },
    delivery: {
      horse: 3.55,
      pin: 1.55,
      seat: [0.95, 1.45],
      at: [0],
      rear: -0.92,
      wide: 1.6,
      tall: 2.35,
      pace: 0.95,
      sinks: 0.34,
      wheels: [0.58, 0.44],
      body: (b: Builder) => {
        b.box(1.26, 0.07, 2.9, HIDE, 0, 0.905, 0.62);
        for (const s of [1, -1]) {
          b.box(0.03, 1.27, 2.06, "#ffffff", s * 0.615, 1.555, 0.22, PAINT);
          prism(
            b,
            [
              [1.24, 0.9],
              [2.06, 0.9],
              [2.08, 1.3],
              [1.9, 1.32],
              [1.7, 1.44],
              [1.56, 1.7],
              [1.52, 2.18],
              [1.24, 2.18],
            ],
            s > 0 ? 0.6 : -0.63,
            s > 0 ? 0.63 : -0.6,
            "#ffffff",
            PAINT,
          );
          b.box(0.008, 0.56, 1.62, CREAM, s * 0.633, 1.72, 0.2);
          if (b.fine) {
            for (const y of [1.42, 2.02]) b.box(0.012, 0.022, 1.72, BRASS, s * 0.634, y, 0.2);
            for (const z of [-0.65, 1.05]) b.box(0.012, 0.62, 0.022, BRASS, s * 0.634, 1.72, z);
            b.box(0.012, 0.022, 2.0, BRASS, s * 0.634, 1.12, 0.22);
          }
          b.box(0.09, 0.09, 2.7, HIDE, s * 0.42, 0.84, 0.55);
          lamp(b, s * 0.7, 1.62, 1.42);
        }
        b.box(1.22, 1.27, 0.03, "#ffffff", 0, 1.555, -0.8, PAINT);
        b.box(0.014, 1.1, 0.012, HIDE, 0, 1.56, -0.818);
        for (const s of [1, -1]) {
          b.box(0.4, 0.42, 0.01, CREAM, s * 0.3, 1.8, -0.818);
          if (b.fine) b.box(0.03, 0.1, 0.03, BRASS, s * 0.05, 1.48, -0.825);
        }
        b.box(1.2, 1.25, 0.025, HIDE, 0, 1.555, 1.0);
        roof(b, 0.7, 2.19, 0.11, -0.9, 2.16, CREAM);
        b.box(1.22, 0.4, 0.03, "#ffffff", 0, 1.1, 2.06, PAINT);
        b.box(1.18, 0.06, 0.42, HIDE, 0, 0.95 + SEAT - 0.03, 1.42);
        b.box(1.18, 0.42, 0.36, HIDE, 0, 1.15, 1.36);
      },
      gear: (b: Builder, snow: boolean, own: CarriageKind) => {
        const { horse } = own,
          pin = pinOf(own);
        if (snow) {
          runners(b, 0.5, -0.65, 0.55, 0.5, 0, MAROON);
          runners(b, 0.5, pin - 0.55, pin + 0.45, 0.5, PART.turns, MAROON);
          shafts(b, { hinge: [0.34, pin + 0.2], horse, part: PART.shafts });
          return;
        }
        for (const s of [1, -1]) {
          wheel(b, s * 0.74, 0.58, 0, PART.hind, "#a9802c");
          wheel(b, s * 0.68, 0.44, pin, PART.fore, "#a9802c");
          spring(b, s * 0.45, 0.7, 0, 0);
          spring(b, s * 0.4, 0.62, pin, PART.turns);
        }
        b.box(1.38, 0.07, 0.07, IRON, 0, 0.58, 0);
        b.box(1.26, 0.07, 0.07, IRON, 0, 0.44, pin, { part: PART.turns });
        b.add(new CylinderGeometry(0.32, 0.32, 0.035, b.fine ? 20 : 8), IRON, {
          part: PART.turns,
          m: b.at(0, 0.77, pin),
        });
        shafts(b, { hinge: [0.5, pin + 0.12], horse, part: PART.shafts });
      },
    },
    buggy: {
      horse: 2.85,
      pin: 1.3,
      seat: [0.78, 0.08],
      at: [0.22, -0.23],
      rear: -0.95,
      wide: 1.45,
      tall: 2.35,
      pace: 1.12,
      sinks: 0.36,
      wheels: [0.56, 0.47],
      alone: 0.45,
      body: (b: Builder) => {
        prism(
          b,
          [
            [-0.46, 0.7],
            [0.98, 0.7],
            [1.02, 0.78],
            [0.38, 0.78],
            [0.32, 1.1],
            [-0.4, 1.1],
            [-0.48, 0.95],
          ],
          -0.47,
          0.47,
          "#ffffff",
          PAINT,
        );
        b.box(0.94, 0.13, 0.5, HIDE, 0, 1.165, 0.06);
        const n = b.fine ? 11 : 6,
          m = b.fine ? 4 : 2;
        shell(
          b,
          Array.from({ length: m }, (_, r) =>
            Array.from({ length: n }, (_, k) => {
              const a = (Math.PI * k) / (n - 1),
                h = r / (m - 1),
                side = Math.abs(Math.cos(a));
              return p3(
                Math.cos(a) * (0.49 + 0.03 * h),
                1.1 + h * (0.6 - 0.34 * side ** 3),
                0.22 - Math.sin(a) ** 0.5 * (0.46 + 0.07 * h),
              );
            }),
          ),
          HIDE,
          {},
          0.05,
        );
        shell(
          b,
          [
            [0.98, 0.76],
            [1.1, 0.95],
            [1.12, 1.2],
          ].map(([z, y]) => [-0.47, 0, 0.47].map((x) => p3(x, y, z))),
          BLACK,
          {},
          0.02,
        );
        const rows = b.fine ? 8 : 5,
          bow = b.fine ? 15 : 7;
        shell(
          b,
          Array.from({ length: rows }, (_, r) => {
            const lean = ((-84 + (116 * r) / (rows - 1)) * Math.PI) / 180,
              long = 0.98 - 0.05 * Math.sin((r / (rows - 1)) * Math.PI);
            return Array.from({ length: bow }, (_, k) => {
              const a = (Math.PI * k) / (bow - 1),
                c = Math.cos(a),
                h = Math.sin(a) ** 0.42 * long;
              return p3(
                Math.sign(c) * Math.abs(c) ** 0.42 * 0.55,
                1.34 + h * Math.cos(lean),
                -0.12 + h * Math.sin(lean),
              );
            });
          }),
          BLACK,
          {},
          0.02,
        );
        for (const s of [1, -1]) {
          if (b.fine)
            b.tube([p3(s * 0.56, 1.36, -0.1), p3(s * 0.56, 1.75, 0.1), p3(s * 0.55, 2.12, 0.34)], 0.011, BRASS, {
              sides: 5,
            });
          b.box(0.16, 0.02, 0.2, IRON, s * 0.56, 0.52, 0.62);
          b.tube([p3(s * 0.46, 0.72, 0.62), p3(s * 0.55, 0.53, 0.62)], 0.012, IRON, { sides: 5 });
          lamp(b, s * 0.53, 1.12, 0.62);
        }
      },
      gear: (b: Builder, snow: boolean, own: CarriageKind) => {
        const { horse } = own,
          pin = pinOf(own);
        if (snow) {
          runners(b, 0.42, -0.6, 1.15, 0.36, 0, MAROON, 0.66);
          shafts(b, { hinge: [0.36, 1.22], horse, part: PART.shafts, thick: 0.022, colour: MAROON });
          return;
        }
        for (const s of [1, -1]) {
          wheel(b, s * 0.68, 0.56, 0, PART.hind, MAROON, { thick: 0.018, spokes: 14 });
          wheel(b, s * 0.66, 0.47, pin, PART.fore, MAROON, { thick: 0.018, spokes: 14 });
          spring(b, s * 0.34, 0.62, 0, 0);
        }
        spring(b, 0, 0.58, pin, PART.turns);
        b.box(1.28, 0.05, 0.05, IRON, 0, 0.56, 0);
        b.box(1.24, 0.05, 0.05, IRON, 0, 0.47, pin, { part: PART.turns });
        b.tube([p3(0, 0.56, 0), p3(0, 0.5, pin)], 0.024, MAROON, { sides: 6 });
        b.tube([p3(0, 0.66, pin), p3(0, 0.73, 0.95)], 0.03, IRON, { sides: 6 });
        shafts(b, { hinge: [0.52, pin + 0.1], horse, part: PART.shafts, thick: 0.022, colour: MAROON });
      },
    },
    cab: {
      horse: 3.45,
      pin: 1.62,
      seat: [1.05, 1.32],
      at: [0],
      rear: -0.68,
      wide: 1.55,
      tall: 2.6,
      pace: 1.05,
      sinks: 0.34,
      wheels: [0.55, 0.42],
      body: (b: Builder) => {
        prism(
          b,
          [
            [-0.5, 0.82],
            [-0.38, 0.66],
            [0.9, 0.66],
            [1.02, 0.82],
            [1.02, 1.38],
            [-0.56, 1.38],
          ],
          -0.6,
          0.6,
          "#ffffff",
          PAINT,
        );
        prism(
          b,
          [
            [-0.56, 1.38],
            [1.02, 1.38],
            [1.0, 2.12],
            [-0.5, 2.12],
          ],
          -0.595,
          0.595,
          BLACK,
        );
        roof(b, 0.63, 2.12, 0.07, -0.56, 1.1, BLACK);
        for (const s of [1, -1]) {
          b.box(0.012, 0.52, 0.52, "#1c2a30", s * 0.6, 1.74, 0.22, { kind: KIND.glass });
          b.box(0.012, 0.4, 0.26, "#1c2a30", s * 0.6, 1.74, -0.26, { kind: KIND.glass });
          b.box(0.012, 0.4, 0.24, "#1c2a30", s * 0.6, 1.74, 0.72, { kind: KIND.glass });
          if (b.fine) {
            for (const z of [-0.08, 0.52]) b.box(0.014, 1.3, 0.012, HIDE, s * 0.603, 1.4, z);
            b.box(0.016, 0.02, 1.52, BRASS, s * 0.603, 1.385, 0.23);
            b.box(0.03, 0.03, 0.09, BRASS, s * 0.62, 1.3, 0.45);
            b.tube(
              [p3(s * 0.52, 2.18, -0.45), p3(s * 0.52, 2.23, -0.4), p3(s * 0.52, 2.23, 0.9), p3(s * 0.52, 2.18, 0.95)],
              0.01,
              BRASS,
            );
          }
          b.box(0.2, 0.02, 0.26, IRON, s * 0.66, 0.4, 0.22);
          b.tube([p3(s * 0.56, 0.68, 0.22), p3(s * 0.66, 0.41, 0.22)], 0.014, IRON, { sides: 5 });
          lamp(b, s * 0.56, 1.52, 1.24);
        }
        b.box(0.44, 0.26, 0.012, "#1c2a30", 0, 1.8, -0.53, { kind: KIND.glass });
        b.box(0.84, 0.36, 0.012, "#1c2a30", 0, 1.86, 1.018, { kind: KIND.glass });
        prism(
          b,
          [
            [1.02, 0.78],
            [1.72, 0.8],
            [2.0, 1.04],
            [2.0, 1.08],
            [1.6, 1.04],
            [1.56, 1.42],
            [1.02, 1.42],
          ],
          -0.44,
          0.44,
          BLACK,
        );
        b.box(0.92, 0.09, 0.44, LEATHER, 0, 1.455, 1.3);
        b.box(0.92, 0.22, 0.05, LEATHER, 0, 1.6, 1.08);
        shell(
          b,
          [
            [2.0, 1.05],
            [2.06, 1.22],
            [2.07, 1.42],
          ].map(([z, y]) => [-0.44, 0, 0.44].map((x) => p3(x, y, z))),
          BLACK,
          {},
          0.02,
        );
      },
      gear: (b: Builder, snow: boolean, own: CarriageKind) => {
        const { horse } = own,
          pin = pinOf(own);
        if (snow) {
          runners(b, 0.48, -0.6, 0.6, 0.42, 0, MAROON);
          runners(b, 0.48, pin - 0.5, pin + 0.42, 0.46, PART.turns, MAROON);
          shafts(b, { hinge: [0.34, pin + 0.2], horse, part: PART.shafts, thick: 0.025 });
          return;
        }
        for (const s of [1, -1]) {
          wheel(b, s * 0.74, 0.55, 0, PART.hind, MAROON, { thick: 0.022 });
          wheel(b, s * 0.68, 0.42, pin, PART.fore, MAROON, { thick: 0.022 });
          spring(b, s * 0.42, 0.64, 0, 0);
          spring(b, s * 0.36, 0.6, pin, PART.turns);
        }
        b.box(1.36, 0.06, 0.06, IRON, 0, 0.55, 0);
        b.box(1.24, 0.06, 0.06, IRON, 0, 0.42, pin, { part: PART.turns });
        b.add(new CylinderGeometry(0.28, 0.28, 0.035, b.fine ? 20 : 8), IRON, {
          part: PART.turns,
          m: b.at(0, 0.75, pin),
        });
        shafts(b, { hinge: [0.48, pin + 0.1], horse, part: PART.shafts, thick: 0.025 });
      },
    },
  };
interface Drawn {
  horse: number;
  pin: number | null;
  floor: number;
  seat: number;
  at: number[];
  pace: number;
  alone?: number;
  tips?: number;
  axle?: number;
}
interface CarriageRow {
  id: string;
  file: string;
  paints: boolean;
  long: number;
  wide: number;
  tall: number;
  front: number;
  rear: number;
  base: number;
  parts: ((number | null)[] | null)[];
  drawn: Drawn;
}
const list: CarriageRow[] = [],
  round = (n: number) => +n.toFixed(3);
for (const [id, own] of Object.entries(KINDS))
  for (const snow of [false, true]) {
    const { horse, sinks, at, wheels } = own,
      by = snow ? sinks : 0,
      floor = own.seat[0] - by,
      seat: number[] = [floor, own.seat[1]],
      pin = snow && (id === "cart" || id === "buggy") ? null : own.pin,
      name = snow ? `${id}-snow` : id,
      told: string[] = [];
    const hinge: [number, number] = snow
      ? [
          id === "dray" || id === "delivery" || id === "cab" ? 0.34 : 0.36,
          id === "cart" ? 1.12 : id === "buggy" ? 1.22 : pinOf(own) + 0.2,
        ]
      : NON_SNOW[id];
    const tip = [TIP[1], horse + TIP[2]],
      falls = ([y, z]: number[]) => {
        const far = Math.hypot(tip[0] - y, tip[1] - z);
        return round(Math.atan2(tip[0] - y, tip[1] - z) + Math.asin(Math.min(1, (y - 0.05) / far)));
      };
    for (const level of ["near", "far"]) {
      const top = builder(level === "near"),
        low = builder(level === "near"),
        path = `${to}/rides/${name}-1-${level}.glb`;
      own.body(top);
      own.gear(low, snow, own);
      at.slice(0, 1).forEach((x) => {
        reins(low, seat, x, horse);
      });
      for (let k = 1; k < top.h.at.length; k += 3) top.h.at[k] -= by;
      const n = top.h.at.length / 3,
        all = (k: "at" | "up" | "tone" | "part") => [...top.h[k], ...low.h[k]];
      const tris = await write(
        path,
        new Float32Array(all("at")),
        new Float32Array(all("up")),
        {
          COLOR_0: ["VEC4", 4, Uint8Array, new Uint8Array(all("tone")), true],
          _PART: ["SCALAR", 1, Uint8Array, new Uint8Array(all("part")), false],
        },
        new Uint32Array([...top.h.index, ...low.h.index.map((k) => k + n)]),
      );
      told.push(`${level} ${tris} tris ${(statSync(path).size / 1e3).toFixed(0)} KB`);
    }
    const mid = pin ?? hinge[1],
      hand = seat[1] + REINS[2],
      front = round(horse + NOSE);
    const row: CarriageRow = {
      id: name,
      file: `${name}-1`,
      paints: true,
      long: round(front - own.rear),
      wide: own.wide,
      tall: round(own.tall - by),
      front,
      rear: own.rear,
      base: own.pin ?? 1,
      parts: [
        snow ? null : [1, 0, wheels[0], 0],
        snow || !wheels[1] ? null : [2, 0, wheels[1], own.pin],
        [17, 0, 0, mid],
        [17, hinge[0], falls(hinge), mid],
        [18, round(hand), round(horse + RING[2]), mid],
      ],
      drawn: {
        horse,
        pin,
        floor: round(floor),
        seat: own.seat[1],
        at,
        pace: own.pace,
        ...(own.alone && { alone: own.alone }),
        ...(!snow && !own.pin && { tips: falls([wheels[0], 0]), axle: wheels[0] }),
      },
    };
    list.push(row);
    console.log(name, told.join("; "), JSON.stringify(row.drawn), JSON.stringify(row.parts));
  }
writeFileSync(`${to}/rides/${NAME}.json`, JSON.stringify(list));
