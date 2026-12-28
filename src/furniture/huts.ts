import type { BufferGeometry } from "three";
import { GLASS } from "./aimed.ts";
import { block, disc, GLOW, plate, sheet, WOOD } from "./forms.ts";
import {
  BOXES,
  CHALK,
  type Coat,
  GLASSY,
  hatch,
  type Hut,
  hutOf,
  IRON,
  JARS,
  METAL,
  ROOM,
  roof,
  SHELVES,
  shell,
  WARM,
} from "./huts-parts.ts";
import { join as joined } from "../draw/shape.ts";
import {
  type BackPart,
  boardedDoor,
  bottleCage,
  electricBox,
  roundVent,
  type ServiceTone,
  stackedCrates,
} from "./service-parts.ts";

const NAME = 5.12,
  STONE = "#a7a294",
  EDGE = "#8f8a7d",
  BOARD = "#c7a777";
const stone_front = (): BufferGeometry => {
  const upper = [-5.6, -3.36, -1.12, 1.12, 3.36, 5.6],
    lower = [-4.7, -1.6, 1.6, 4.7],
    hole = (x: number, half: number, low: number, top: number) =>
      [
        [x - half, low],
        [x - half, top],
        [x + half, top],
        [x + half, low],
      ] as const,
    holes = [...upper.map((x) => hole(x, 0.55, 4.95, 6.95)), ...lower.map((x) => hole(x, 1.05, 0.1, 3.1))];
  return joined([
    sheet(
      [
        [-6.7, -0.8],
        [6.7, -0.8],
        [6.7, 7.9],
        [-6.7, 7.9],
      ],
      0.6,
      0,
      STONE,
      0,
      ...holes,
    ),
    ...upper.flatMap((x) => [
      block([1.12, 2.02, 0.05], [x, 5.95, -0.22], BOARD, WOOD),
      block([1.5, 0.3, 0.12], [x, 7.12, 0.03], EDGE),
      block([1.4, 0.14, 0.2], [x, 4.87, 0.05], EDGE),
    ]),
    ...lower.flatMap((x) => [
      ...[-0.7, 0, 0.7].map((q, k) => block([0.68, 3.02, 0.05], [x + q, 1.6, -0.2 - (k % 2) * 0.01], BOARD, WOOD)),
      block([2.5, 0.32, 0.12], [x, 3.28, 0.03], EDGE),
    ]),
    block([13.4, 0.22, 0.16], [0, 4.1, 0.05], EDGE),
    block([13.4, 0.45, 0.5], [0, 7.95, 0.05], "#6d5f4f"),
    block([13.4, 0.5, 0.1], [0, 0.0, 0.04], EDGE),
    block([10.5, 6.9, 9.2], [-1.45, 2.75, -5.2], "#b9ab92"),
    block([10.5, 0.08, 9.2], [-1.45, 6.24, -5.2], "#cfc5b2"),
  ]);
};
const roomShell = (h: Hut): BufferGeometry[] => {
  const { wide, coat } = h,
    innerWide = wide - 0.28,
    roomDepth = -0.14 - ROOM,
    midZ = (-0.14 + ROOM) / 2;
  return [
    block([innerWide, 0.14, roomDepth], [0, 0.03, midZ], coat.wood[1], WOOD),
    block([innerWide, 2.3, 0.04], [0, 1.27, ROOM + 0.02], WARM, GLOW),
    block([innerWide, 0.07, roomDepth], [0, 2.43, midZ], coat.trim),
  ];
};
const menuBoard = (h: Hut): BufferGeometry[] => {
  const { coat } = h,
    y = 1.95,
    z = ROOM + 0.06;
  return [
    block([1.15, 0.62, 0.035], [0, y, z], CHALK),
    block([1.27, 0.06, 0.06], [0, y + 0.34, z], coat.wood[1], WOOD),
    block([1.27, 0.06, 0.06], [0, y - 0.34, z], coat.wood[1], WOOD),
    block([0.06, 0.74, 0.06], [-0.605, y, z], coat.wood[1], WOOD),
    block([0.06, 0.74, 0.06], [0.605, y, z], coat.wood[1], WOOD),
    block([1.27, 0.035, 0.1], [0, y - 0.395, ROOM + 0.09], coat.wood[1], WOOD),
  ];
};
const shelfItems = (x: number, wide: number): BufferGeometry[] => {
  const out: BufferGeometry[] = [];
  for (const [row, y] of SHELVES.entries())
    for (let k = 0; k < 3; k += 1) {
      const px = x + (k - 1) * (wide / 3.2),
        salt = Math.round(Math.abs(x) * 10 + y * 10 + k + row),
        base = y + 0.0225;
      if (k === 1) {
        const color = JARS[salt % JARS.length];
        out.push(disc(0.062, 0.16, color, false).translate(px, base, ROOM + 0.17));
        out.push(block([0.09, 0.028, 0.09], [px, base + 0.174, ROOM + 0.17], IRON));
      } else {
        const tall = 0.12 + (salt % 3) * 0.025,
          boxWide = 0.15 + (salt % 2) * 0.03;
        out.push(block([boxWide, tall, 0.16], [px, base + tall / 2, ROOM + 0.16], BOXES[salt % BOXES.length]));
      }
    }
  return out;
};
const shelfUnit = (h: Hut, side: number): BufferGeometry[] => {
  const { half, coat } = h,
    innerHalf = half - 0.14,
    wide = Math.min(1.05, innerHalf - 1.15),
    x = side * (0.7 + (innerHalf - 0.7) / 2),
    out: BufferGeometry[] = [];
  for (const y of SHELVES) {
    out.push(
      block([wide, 0.045, 0.22], [x, y, ROOM + 0.17], coat.wood[0], WOOD),
      block([0.045, 0.16, 0.14], [x - wide / 2 + 0.08, y - 0.1, ROOM + 0.12], coat.wood[1], WOOD),
      block([0.045, 0.16, 0.14], [x + wide / 2 - 0.08, y - 0.1, ROOM + 0.12], coat.wood[1], WOOD),
    );
  }
  out.push(...shelfItems(x, wide));
  return out;
};
const pendants = (h: Hut): BufferGeometry[] => {
  const { hatch } = h,
    x = hatch * 0.52,
    z = -0.85,
    out: BufferGeometry[] = [];
  for (const s of [-1, 1])
    out.push(
      block([0.02, 0.24, 0.02], [s * x, 2.275, z], IRON),
      disc(0.14, 0.13, IRON, false).translate(s * x, 2.03, z),
      block([0.13, 0.045, 0.13], [s * x, 1.995, z], WARM, GLOW),
    );
  return out;
};
const backCounter = (h: Hut): BufferGeometry[] => {
  const { wide, coat } = h,
    width = wide - 0.6;
  return [
    block([width, 0.8, 0.58], [0, 0.5, ROOM + 0.34], coat.wood[1], WOOD),
    block([width + 0.08, 0.06, 0.64], [0, 0.93, ROOM + 0.35], coat.wood[0], WOOD),
  ];
};
const fryer = (h: Hut): BufferGeometry[] => {
  const x = h.hatch * 0.48,
    z = ROOM + 0.34,
    top = 0.96;
  return [
    block([0.72, 0.36, 0.48], [x, top + 0.18, z], METAL),
    block([0.58, 0.04, 0.38], [x, top + 0.36, z], IRON),
    block([0.5, 0.012, 0.3], [x, top + 0.382, z], "#4c3c26"),
    block([0.32, 0.025, 0.025], [x, top + 0.54, z + 0.14], METAL),
    block([0.022, 0.16, 0.022], [x - 0.15, top + 0.46, z + 0.14], METAL),
    block([0.022, 0.16, 0.022], [x + 0.15, top + 0.46, z + 0.14], METAL),
  ];
};
const iceCase = (h: Hut): BufferGeometry[] => {
  const { coat } = h,
    z = ROOM + 0.34,
    top = 0.96,
    flavors = ["#e6dcc6", "#c98f98", "#9aa78a", "#6d513f"],
    out: BufferGeometry[] = [
      block([1.55, 0.14, 0.58], [0, top + 0.07, z], coat.trim, WOOD),
      block([1.55, 0.42, 0.02], [0, top + 0.35, z + 0.29], GLASSY, GLASS),
      block([0.02, 0.42, 0.55], [-0.775, top + 0.35, z], GLASSY, GLASS),
      block([0.02, 0.42, 0.55], [0.775, top + 0.35, z], GLASSY, GLASS),
      block([1.55, 0.02, 0.58], [0, top + 0.56, z], GLASSY, GLASS),
    ];
  flavors.forEach((color, k) => out.push(disc(0.115, 0.13, color, false).translate((k - 1.5) * 0.34, top + 0.14, z)));
  for (const s of [-1, 1])
    out.push(
      block([0.04, 0.44, 0.04], [s * 0.795, top + 0.35, z + 0.29], METAL),
      block([0.04, 0.04, 0.62], [s * 0.795, top + 0.57, z], METAL),
    );
  out.push(block([1.6, 0.04, 0.04], [0, top + 0.57, z + 0.29], METAL));
  return out;
};
const inside = (h: Hut): BufferGeometry[] => [
  ...roomShell(h),
  ...menuBoard(h),
  ...[-1, 1].flatMap((s) => shelfUnit(h, s)),
  ...pendants(h),
  ...backCounter(h),
  ...(h.coat.serve === "fryer" ? fryer(h) : iceCase(h)),
];

const BACKS: Record<BackPart, (tone: ServiceTone) => BufferGeometry[]> = {
  door: boardedDoor,
  vent: roundVent,
  electric: electricBox,
  gas: bottleCage,
  crates: stackedCrates,
};
const backWall = (h: Hut, parts: readonly BackPart[]): BufferGeometry[] => {
  const { half, deep, coat } = h,
    tone: ServiceTone = { wood: coat.wood[0], dark: coat.wood[1], metal: METAL, iron: IRON },
    mount = (kind: BackPart, x: number, y: number): BufferGeometry[] =>
      BACKS[kind](tone).map((g) => g.rotateY(Math.PI).translate(x, y, -deep));
  return parts.flatMap((kind) => {
    if (kind === "door") return mount(kind, -half + 1.05, 0);
    if (kind === "vent") return mount(kind, half - 0.8, 2.35);
    if (kind === "electric") return mount(kind, half - 1.4, 1.35);
    return mount(kind, half - 0.55, 0);
  });
};

const hut = (wide: number, deep: number, coat: Coat, back: readonly BackPart[]): BufferGeometry => {
  const h = hutOf(wide, deep, coat);
  return joined([...shell(h), ...roof(h), ...hatch(h), ...inside(h), ...backWall(h, back)]);
};

export const huts = {
  hut_red: (back: readonly BackPart[] = []) =>
    hut(
      5,
      5,
      {
        wall: ["#7d2a24", "#6e241f", "#863129"],
        trim: "#e6dcc6",
        roof: ["#5b5148", "#534940", "#4a4139"],
        shade: ["#e6dcc6", "#7d2a24"],
        wood: ["#8a6b4a", "#6b5138"],
        serve: "fryer",
      },
      back,
    ),
  hut_blue: (back: readonly BackPart[] = []) =>
    hut(
      4.6,
      5,
      {
        wall: ["#c98f98", "#bd828c", "#d39ba3"],
        trim: "#e6dcc6",
        roof: ["#46607f", "#3e5673", "#364c66"],
        shade: ["#e6dcc6", "#46607f"],
        wood: ["#8a6b4a", "#6b5138"],
        serve: "icecream",
      },
      back,
    ),
  hut_name: () => plate(2.6, 2.6 / NAME, "#f6eeda"),
  stone_front,
};
