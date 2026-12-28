import { BufferGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { join as joined } from "../draw/shape.ts";
import { GLASS } from "./aimed.ts";
import { block, disc, GLOW, limb, PAINT, painted } from "./forms.ts";
import { grounded, turned } from "./nordic-street-parts.ts";

const RED = "#9c3a32",
  DARK_RED = "#7d2e28",
  IRON = "#34383b",
  STEEL = "#8d9396",
  LIGHT_STEEL = "#b2b7b9",
  LABEL = "#dedcd3",
  GREEN = "#3f5a4c",
  DARK_GREEN = "#31463c",
  GLASS_DARK = "#35444b",
  SHELL = "#cfd3cf",
  CABLE = "#24282a",
  BRASS = "#a88445",
  BOOTH = "#3f5b73",
  CABINET = "#70787b",
  BIN_BLUE = "#425d70",
  BIN_GREEN = "#4b6451",
  BIN_GREY = "#555a5c",
  PANEL = "#2b2f31";

const round = (
  [wide, high, deep]: readonly [number, number, number],
  [x, y, z]: readonly [number, number, number],
  code: string,
  look = PAINT,
): BufferGeometry => {
  const radius = Math.min(0.03, Math.min(wide, high, deep) * 0.22);
  return painted(new RoundedBoxGeometry(wide, high, deep, 1, radius), code, look).translate(x, y, z);
};
const pillar = (radius: number, bottom: number, top: number, code: string, fine: boolean): BufferGeometry => {
  const bevel = Math.min(0.012, radius * 0.25, (top - bottom) * 0.2),
    sides = fine ? 14 : 8;
  return turned(
    [
      [0.0005, bottom],
      [radius - bevel, bottom],
      [radius, bottom + bevel],
      [radius, top - bevel],
      [radius - bevel, top],
      [0.0005, top],
    ],
    sides,
    code,
  );
};
const faceDisc = (radius: number, code: string, fine: boolean, look = PAINT): BufferGeometry =>
  painted(disc(radius, 0.018, code, fine).rotateX(Math.PI / 2), code, look);
const postBox = (fine: boolean): BufferGeometry =>
  grounded(
    joined([
      round([0.5, 0.82, 0.46], [0, 0.59, 0], RED),
      pillar(0.25, -0.23, 0.23, RED, fine)
        .rotateX(Math.PI / 2)
        .translate(0, 0.95, 0),
      ...[-0.19, 0.19].flatMap((x) => [-0.17, 0.17].map((z) => round([0.055, 0.23, 0.055], [x, 0.115, z], IRON))),
      round([0.3, 0.16, 0.03], [0, 0.89, 0.238], DARK_RED),
      round([0.15, 0.024, 0.036], [0, 0.89, 0.258], STEEL),
      block([0.24, 0.2, 0.02], [0, 0.56, 0.24], LABEL),
      block([0.24, 0.018, 0.024], [0, 1.01, 0.248], PANEL),
    ]),
  );
const meter = (fine: boolean): BufferGeometry =>
  grounded(
    joined([
      round([0.32, 0.07, 0.26], [0, 0.035, 0], DARK_GREEN),
      pillar(0.12, 0.06, 1.1, GREEN, fine),
      round([0.34, 0.27, 0.24], [0, 1.195, 0], GREEN),
      turned(
        [
          [0.16, 1.32],
          [0.155, 1.34],
          [0.125, 1.37],
          [0.07, 1.392],
          [0.0005, 1.4],
        ],
        fine ? 16 : 8,
        DARK_GREEN,
      ),
      block([0.19, 0.11, 0.018], [0, 1.25, 0.122], GLASS_DARK, GLASS),
      block([0.1, 0.026, 0.018], [0, 1.15, 0.122], PANEL),
      block([0.2, 0.02, 0.012], [0, 1.34, 0.122], LIGHT_STEEL),
    ]),
  );
const charger = (fine: boolean): BufferGeometry =>
  grounded(
    joined([
      round([0.4, 0.12, 0.3], [0, 0.06, 0], CABLE),
      round([0.36, 1.6, 0.28], [0, 0.9, 0], SHELL),
      block([0.25, 0.17, 0.02], [0, 1.44, 0.142], GLASS_DARK, GLASS),
      block([0.16, 0.022, 0.016], [0, 1.62, 0.142], "#b9d8bf", GLOW),
      round([0.11, 0.14, 0.06], [0, 0.87, 0.16], PANEL),
      round([0.065, 0.11, 0.065], [0, 0.87, 0.185], CABLE),
      block([0.035, 0.025, 0.03], [0, 0.79, 0.174], LIGHT_STEEL),
      limb(
        [
          [0, 0.78, 0.185, 0.014],
          [0.05, 0.57, 0.225, 0.014],
          [0.16, 0.43, 0.185, 0.014],
          [0.24, 0.63, 0.12, 0.014],
          [0.15, 1.02, 0.14, 0.014],
        ],
        CABLE,
        fine,
        PAINT,
        8,
      ),
    ]),
  );
const tap = (fine: boolean): BufferGeometry =>
  grounded(
    joined([
      round([0.34, 0.06, 0.34], [0, 0.03, 0], STEEL),
      round([0.18, 1, 0.16], [0, 0.55, 0], STEEL),
      round([0.12, 0.07, 0.32], [0, 0.69, 0.17], STEEL),
      turned(
        [
          [0.0005, 0.63],
          [0.1, 0.65],
          [0.19, 0.7],
          [0.23, 0.77],
          [0.24, 0.79],
          [0.225, 0.795],
          [0.19, 0.74],
          [0.11, 0.69],
          [0.0005, 0.68],
        ],
        fine ? 18 : 9,
        STEEL,
      ).translate(0, 0, 0.35),
      disc(0.16, 0.012, "#6f8f91", fine).translate(0, 0.748, 0.35),
      limb(
        [
          [0, 0.93, 0.06, 0.026],
          [0, 0.985, 0.18, 0.024],
          [0, 0.985, 0.3, 0.022],
          [0, 0.935, 0.34, 0.02],
        ],
        BRASS,
        fine,
        PAINT,
        8,
      ),
      round([0.1, 0.05, 0.04], [0, 0.86, 0.105], LIGHT_STEEL),
    ]),
  );
const phonePost = (fine: boolean): BufferGeometry =>
  grounded(
    joined([
      round([0.3, 0.05, 0.4], [0, 0.025, 0.02], IRON),
      round([0.14, 1.05, 0.12], [0, 0.575, -0.08], STEEL),
      round([0.42, 0.62, 0.26], [0, 1.31, -0.02], CABINET),
      round([0.68, 1, 0.04], [0, 1.5, -0.13], CABINET),
      ...[-0.34, 0.34].map((x) => round([0.04, 1, 0.38], [x, 1.5, 0.06], BOOTH)),
      round([0.78, 0.12, 0.52], [0, 2.04, 0.04], BOOTH),
      block([0.18, 0.14, 0.018], [0.08, 1.42, 0.112], LIGHT_STEEL),
      block([0.12, 0.03, 0.016], [0.08, 1.45, 0.122], PANEL),
      round([0.075, 0.3, 0.075], [-0.16, 1.44, 0.17], CABLE),
      round([0.095, 0.065, 0.09], [-0.16, 1.57, 0.18], CABLE),
      round([0.095, 0.065, 0.09], [-0.16, 1.31, 0.18], CABLE),
      limb(
        [
          [-0.16, 1.28, 0.19, 0.009],
          [-0.22, 1.15, 0.22, 0.009],
          [-0.16, 1.04, 0.2, 0.009],
          [-0.05, 1.06, 0.17, 0.009],
          [-0.02, 1.19, 0.13, 0.009],
        ],
        CABLE,
        fine,
        PAINT,
        6,
      ),
    ]),
  );
const BINS = [
  { x: -0.43, code: BIN_BLUE, kind: "round" },
  { x: 0, code: BIN_GREEN, kind: "slot" },
  { x: 0.43, code: BIN_GREY, kind: "flap" },
] as const;
const pictogram = (kind: (typeof BINS)[number]["kind"], x: number): BufferGeometry[] => {
  if (kind === "round")
    return [
      block([0.045, 0.08, 0.01], [x, 0.61, 0.256], PANEL),
      block([0.022, 0.03, 0.01], [x, 0.665, 0.256], PANEL),
      block([0.03, 0.012, 0.01], [x, 0.686, 0.256], PANEL),
    ];
  if (kind === "slot")
    return [
      block([0.075, 0.095, 0.01], [x, 0.625, 0.256], PANEL),
      block([0.05, 0.009, 0.006], [x, 0.65, 0.263], LABEL),
      block([0.05, 0.009, 0.006], [x, 0.625, 0.263], LABEL),
      block([0.035, 0.009, 0.006], [x, 0.6, 0.263], LABEL),
    ];
  return [
    block([0.06, 0.07, 0.01], [x, 0.61, 0.256], PANEL),
    block([0.082, 0.014, 0.01], [x, 0.655, 0.256], PANEL),
    block([0.022, 0.014, 0.01], [x, 0.671, 0.256], PANEL),
  ];
};
const opening = (kind: (typeof BINS)[number]["kind"], x: number, code: string, fine: boolean): BufferGeometry[] => {
  if (kind === "round")
    return [
      faceDisc(0.102, LIGHT_STEEL, fine).translate(x, 0.92, 0.242),
      faceDisc(0.078, PANEL, fine).translate(x, 0.92, 0.256),
    ];
  if (kind === "slot")
    return [
      block([0.24, 0.12, 0.02], [x, 0.92, 0.246], LIGHT_STEEL),
      block([0.19, 0.065, 0.018], [x, 0.92, 0.258], PANEL),
    ];
  return [
    block([0.22, 0.13, 0.018], [x, 0.92, 0.246], PANEL),
    painted(new RoundedBoxGeometry(0.23, 0.13, 0.026, 1, 0.012), code)
      .rotateX(-0.32)
      .translate(x, 0.905, 0.266),
  ];
};
const recycling = (fine: boolean): BufferGeometry =>
  grounded(
    joined([
      round([1.28, 0.06, 0.54], [0, 0.03, 0], IRON),
      ...BINS.flatMap(({ x, code, kind }) => [
        round([0.38, 1.02, 0.48], [x, 0.57, 0], code),
        ...opening(kind, x, code, fine),
        block([0.22, 0.18, 0.014], [x, 0.62, 0.246], LABEL),
        ...pictogram(kind, x),
      ]),
    ]),
  );
export const streetMetal = { post_box: postBox, meter, charger, tap, phone_post: phonePost, recycling };
