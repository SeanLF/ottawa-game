import type { BufferGeometry } from "three";
import { block, CLOTH, disc, type Spot, sheet, WOOD } from "./shape-primitives.ts";

export interface Coat {
  wall: readonly [string, string, string];
  trim: string;
  roof: readonly [string, string, string];
  shade: readonly [string, string];
  wood: readonly [string, string];
  serve: "fryer" | "icecream";
}
export interface Hut {
  wide: number;
  deep: number;
  half: number;
  hatch: number;
  coat: Coat;
  slope: number;
  tan: number;
  roofLen: number;
  roofReach: number;
  roofDepth: number;
}
const BASE = -0.3,
  EAVES = 2.7,
  PEAK = 4.25,
  LOW = 1.05,
  TOP = 2.2,
  SKIRT = 0.35,
  OVERHANG = 0.35,
  BOARD = 0.14,
  ROOM = -2.55,
  SHELVES = [1.42, 1.86],
  DARK = "#4d4840",
  METAL = "#7b7e79",
  IRON = "#474b48",
  CHALK = "#2f3431",
  WARM = "#e6dcc6",
  GLASSY = "#b7c3c2",
  BOXES = ["#8a9a82", "#6c7d88", "#a98755", "#d8ccb3", "#7a6045", "#8f4a42"],
  JARS = ["#9b744a", "#7f8667", "#8a4a43", "#c2b293"];

export { BOXES, CHALK, GLASSY, IRON, JARS, METAL, ROOM, SHELVES, WARM };
export const hutOf = (wide: number, deep: number, coat: Coat): Hut => {
  const half = wide / 2,
    slope = Math.atan2(PEAK - EAVES, half),
    roofReach = half + OVERHANG;
  return {
    wide,
    deep,
    half,
    hatch: half - 0.75,
    coat,
    slope,
    tan: Math.tan(slope),
    roofLen: roofReach / Math.cos(slope),
    roofReach,
    roofDepth: deep + OVERHANG * 2,
  };
};
const cuts = (from: number, to: number, forced: readonly number[] = []): number[] => {
  const many = Math.max(1, Math.ceil((to - from) / BOARD)),
    own = Array.from({ length: many - 1 }, (_, k) => from + ((to - from) * (k + 1)) / many),
    all = [...own, ...forced.filter((x) => x > from && x < to)].sort((a, b) => a - b);
  return [from, ...all, to];
};
const gableTop = (h: Hut, x: number): number => PEAK - Math.abs(x) * h.tan - 0.02;
const strip = (x0: number, x1: number, low: number, top0: number, top1: number): Spot[] => [
  [x0, low],
  [x0, top0],
  [x1, top1],
  [x1, low],
];
const band = (x0: number, x1: number, top0: number, top1: number, drop: number): Spot[] => [
  [x0, top0],
  [x1, top1],
  [x1, top1 - drop],
  [x0, top0 - drop],
];
const panel = (rim: readonly Spot[], zFront: number, color: string, deep = 0.04): BufferGeometry =>
  sheet(rim, deep, zFront, color, WOOD);
const gableRim = (half: number): Spot[] => [
  [-half, BASE],
  [half, BASE],
  [half, EAVES],
  [0, PEAK],
  [-half, EAVES],
];
const battens = (h: Hut, at: readonly number[], zFront: number, hole = false): BufferGeometry[] =>
  at.slice(1, -1).flatMap((x) => {
    const wide = 0.026,
      x0 = x - wide / 2,
      x1 = x + wide / 2,
      top0 = gableTop(h, x0),
      top1 = gableTop(h, x1),
      color = h.coat.wall[1];
    if (!hole) return [panel(strip(x0, x1, SKIRT, top0, top1), zFront, color, 0.018)];
    return [
      panel(strip(x0, x1, SKIRT, LOW, LOW), zFront, color, 0.018),
      panel(strip(x0, x1, TOP, top0, top1), zFront, color, 0.018),
    ];
  });
const gableFront = (h: Hut): BufferGeometry[] => {
  const { half, hatch, coat } = h,
    out: BufferGeometry[] = [
      sheet(gableRim(half), 0.1, -0.04, coat.wall[0], WOOD, [
        [-hatch, LOW],
        [-hatch, TOP],
        [hatch, TOP],
        [hatch, LOW],
      ]),
    ],
    groups = [
      { at: cuts(-half, -hatch), hole: false },
      { at: cuts(-hatch, hatch, [0]), hole: true },
      { at: cuts(hatch, half), hole: false },
    ];
  for (const { at, hole } of groups)
    for (let k = 0; k + 1 < at.length; k += 1) {
      const x0 = at[k],
        x1 = at[k + 1],
        color = coat.wall[k % 3],
        top0 = gableTop(h, x0),
        top1 = gableTop(h, x1);
      if (!hole) out.push(panel(strip(x0, x1, SKIRT, top0, top1), 0, color));
      else {
        out.push(panel(strip(x0, x1, SKIRT, LOW, LOW), 0, color));
        out.push(panel(strip(x0, x1, TOP, top0, top1), 0, color));
      }
    }
  for (const { at, hole } of groups) out.push(...battens(h, at, 0.02, hole));
  return out;
};
const gableBack = (h: Hut): BufferGeometry[] => {
  const { half, deep, coat } = h,
    out: BufferGeometry[] = [panel(gableRim(half), -deep + 0.14, coat.wall[0], 0.1)],
    at = cuts(-half, half, [0]);
  for (let k = 0; k + 1 < at.length; k += 1) {
    const x0 = at[k],
      x1 = at[k + 1];
    out.push(panel(strip(x0, x1, SKIRT, gableTop(h, x0), gableTop(h, x1)), -deep + 0.04, coat.wall[(k + 1) % 3]));
  }
  out.push(...battens(h, at, -deep));
  return out;
};
const sideWalls = (h: Hut): BufferGeometry[] => {
  const { half, deep, coat } = h,
    out: BufferGeometry[] = [],
    at = cuts(-deep, 0),
    height = EAVES - SKIRT,
    midY = (EAVES + SKIRT) / 2;
  for (const s of [-1, 1]) {
    out.push(block([0.1, EAVES - BASE, deep], [s * (half - 0.09), (EAVES + BASE) / 2, -deep / 2], coat.wall[0], WOOD));
    for (let k = 0; k + 1 < at.length; k += 1) {
      const z0 = at[k],
        z1 = at[k + 1];
      out.push(block([0.04, height, z1 - z0], [s * (half - 0.02), midY, (z0 + z1) / 2], coat.wall[k % 3], WOOD));
    }
    for (const z of at.slice(1, -1))
      out.push(block([0.02, height, 0.026], [s * (half + 0.01), midY, z], coat.wall[1], WOOD));
  }
  return out;
};
const cornerBoards = (h: Hut): BufferGeometry[] => {
  const { half, deep, coat } = h,
    tall = EAVES - SKIRT,
    midY = (EAVES + SKIRT) / 2;
  return [-1, 1].flatMap((s) => [
    block([0.16, tall, 0.16], [s * (half - 0.06), midY, -0.06], coat.trim, WOOD),
    block([0.16, tall, 0.16], [s * (half - 0.06), midY, -deep + 0.06], coat.trim, WOOD),
  ]);
};
const skirting = (h: Hut): BufferGeometry[] => {
  const { half, deep, wide } = h,
    midY = (SKIRT + BASE) / 2,
    tall = SKIRT - BASE;
  return [
    block([wide + 0.08, tall, 0.06], [0, midY, -0.01], DARK),
    block([wide + 0.08, tall, 0.06], [0, midY, -deep + 0.01], DARK),
    ...[-1, 1].map((s) => block([0.06, tall, deep], [s * (half + 0.01), midY, -deep / 2], DARK)),
  ];
};
const eaveTrim = (h: Hut): BufferGeometry[] => {
  const { half, deep, coat } = h;
  return [-1, 1].map((s) => block([0.06, 0.11, deep], [s * (half + 0.01), EAVES - 0.065, -deep / 2], coat.trim, WOOD));
};
export const shell = (h: Hut): BufferGeometry[] => [
  ...gableFront(h),
  ...gableBack(h),
  ...sideWalls(h),
  ...cornerBoards(h),
  ...skirting(h),
  ...eaveTrim(h),
];
const roofAt = (h: Hut, side: number, along: number, lift: number): Spot => [
  side * (along * Math.cos(h.slope) + lift * Math.sin(h.slope)),
  PEAK - along * Math.sin(h.slope) + lift * Math.cos(h.slope),
];
const roofDeck = (h: Hut): BufferGeometry[] => {
  const { coat, roofLen, roofDepth, deep, slope } = h;
  return [-1, 1].map((s) => {
    const [x, y] = roofAt(h, s, roofLen / 2, 0);
    return block([roofLen, 0.07, roofDepth], [x, y, -deep / 2], coat.roof[2], WOOD, [0, 0, -s * slope]);
  });
};
const shingles = (h: Hut): BufferGeometry[] => {
  const { coat, roofLen, roofDepth, deep, slope } = h,
    rows = 9,
    tabs = Math.max(4, Math.round(roofDepth / 0.72)),
    rowLen = roofLen / rows,
    tabDeep = roofDepth / tabs,
    out: BufferGeometry[] = [];
  for (const s of [-1, 1])
    for (let r = 0; r < rows; r += 1) {
      const along = roofLen - (r + 0.5) * rowLen,
        lift = 0.045 + r * 0.008,
        [x, y] = roofAt(h, s, along, lift);
      for (let t = 0; t < tabs; t += 1) {
        const z = -deep - OVERHANG + (t + 0.5) * tabDeep,
          color = coat.roof[(r + t) % coat.roof.length];
        out.push(block([rowLen * 1.1, 0.026, tabDeep], [x, y, z], color, WOOD, [0, 0, -s * slope]));
      }
    }
  return out;
};
const ridgeCap = (h: Hut): BufferGeometry[] => {
  const { coat, roofDepth, deep } = h;
  return [block([0.34, 0.09, roofDepth + 0.04], [0, PEAK + 0.075, -deep / 2], coat.roof[2], WOOD)];
};
const bargeboards = (h: Hut): BufferGeometry[] => {
  const { deep, coat, roofReach } = h,
    drop = 0.15,
    out: BufferGeometry[] = [];
  for (const z of [OVERHANG, -deep - 0.3]) {
    for (const [x0, x1] of [
      [-roofReach, 0],
      [0, roofReach],
    ]) {
      const top0 = PEAK - Math.abs(x0) * h.tan + 0.01,
        top1 = PEAK - Math.abs(x1) * h.tan + 0.01;
      out.push(panel(band(x0, x1, top0, top1, drop), z, coat.trim, 0.05));
    }
  }
  return out;
};
const ventPipe = (h: Hut): BufferGeometry[] => {
  const x = h.half * 0.24,
    z = -h.deep * 0.58,
    along = x / Math.cos(h.slope),
    [, y] = roofAt(h, 1, along, 0.06);
  return [
    disc(0.055, 0.32, METAL, false).translate(x, y - 0.06, z),
    disc(0.09, 0.045, IRON, false).translate(x, y + 0.25, z),
  ];
};
export const roof = (h: Hut): BufferGeometry[] => [
  ...roofDeck(h),
  ...shingles(h),
  ...ridgeCap(h),
  ...bargeboards(h),
  ...ventPipe(h),
];
const beam = (
  spot: readonly [number, number],
  from: readonly [number, number],
  to: readonly [number, number],
  thick: number,
  color: string,
): BufferGeometry => {
  const [x, wide] = spot,
    [y0, z0] = from,
    [y1, z1] = to,
    dy = y1 - y0,
    dz = z1 - z0;
  return block([wide, thick, Math.hypot(dy, dz)], [x, (y0 + y1) / 2, (z0 + z1) / 2], color, WOOD, [
    Math.atan2(-dy, dz),
    0,
    0,
  ]);
};
const hatchFrame = (h: Hut): BufferGeometry[] => {
  const { hatch, coat } = h,
    tall = TOP - LOW + 0.2,
    midY = (LOW + TOP) / 2;
  return [
    block([0.12, tall, 0.26], [-(hatch + 0.06), midY, -0.02], coat.wood[1], WOOD),
    block([0.12, tall, 0.26], [hatch + 0.06, midY, -0.02], coat.wood[1], WOOD),
    block([hatch * 2 + 0.36, 0.12, 0.26], [0, TOP + 0.06, -0.02], coat.wood[1], WOOD),
  ];
};
const shutter = (h: Hut): BufferGeometry[] => {
  const { hatch, coat } = h,
    wide = hatch * 2 - 0.1,
    plank = wide / 3,
    out: BufferGeometry[] = [],
    folds: readonly (readonly [readonly [number, number], readonly [number, number]])[] = [
      [
        [TOP + 0.005, 0.05],
        [TOP + 0.15, 0.16],
      ],
      [
        [TOP + 0.15, 0.16],
        [TOP + 0.02, 0.28],
      ],
    ];
  folds.forEach(([from, to], leaf) => {
    for (let k = 0; k < 3; k += 1)
      out.push(beam([(k - 1) * plank, plank - 0.012], from, to, 0.04, coat.wood[(leaf + k) % 2]));
  });
  for (const s of [-1, 1]) out.push(beam([s * (hatch - 0.14), 0.035], [2.0, 0.09], [2.14, 0.27], 0.035, coat.wood[1]));
  return out;
};
const scallop = (x: number, wide: number, color: string): BufferGeometry => {
  const top = 2.165,
    drop = 0.08,
    bulge = Math.min(0.11, wide * 0.28),
    x0 = x - wide / 2 + 0.006,
    x1 = x + wide / 2 - 0.006,
    rim: Spot[] = [
      [x0, top],
      [x1, top],
      [x1, top - drop],
    ];
  for (let k = 1; k < 4; k += 1) {
    const t = k / 4;
    rim.push([x1 + (x0 - x1) * t, top - drop - bulge * Math.sin(Math.PI * t)]);
  }
  rim.push([x0, top - drop]);
  return sheet(rim, 0.024, 1.32, color, CLOTH);
};
const awning = (h: Hut): BufferGeometry[] => {
  const { hatch, coat } = h,
    wide = hatch * 2 + 0.66,
    stripes = Math.round(wide / 0.46),
    stripe = wide / stripes,
    tip = Math.atan2(0.27, 1.28),
    out: BufferGeometry[] = [];
  for (let k = 0; k < stripes; k += 1) {
    const x = -wide / 2 + (k + 0.5) * stripe,
      color = coat.shade[k % 2];
    out.push(block([stripe, 0.036, 1.31], [x, 2.295, 0.66], color, CLOTH, [tip, 0, 0]));
    out.push(scallop(x, stripe, color));
  }
  for (const s of [-1, 1]) out.push(beam([s * (hatch + 0.08), 0.032], [2.09, 0.06], [2.17, 1.22], 0.032, coat.wood[1]));
  return out;
};
const napkin = (h: Hut): BufferGeometry[] => {
  const x = -(h.hatch - 0.22),
    base = LOW;
  return [
    block([0.3, 0.16, 0.2], [x, base + 0.08, 0.2], METAL),
    block([0.22, 0.02, 0.04], [x, base + 0.165, 0.255], IRON),
    block([0.18, 0.025, 0.025], [x, base + 0.18, 0.255], WARM),
  ];
};
const counter = (h: Hut): BufferGeometry[] => {
  const { hatch, coat } = h,
    wide = hatch * 2 + 0.44,
    spots = [-(wide / 2 - 0.3), 0, wide / 2 - 0.3],
    out: BufferGeometry[] = [
      block([wide, 0.11, 0.62], [0, LOW - 0.055, 0.16], coat.wood[0], WOOD),
      block([wide, 0.06, 0.04], [0, LOW - 0.14, 0.46], coat.wood[1], WOOD),
    ];
  for (const x of spots) {
    out.push(
      block([0.09, 0.32, 0.06], [x, 0.78, 0.04], coat.wood[1], WOOD),
      block([0.09, 0.07, 0.48], [x, 0.905, 0.24], coat.wood[1], WOOD),
      beam([x, 0.07], [0.68, 0.04], [0.92, 0.38], 0.05, coat.wood[1]),
    );
  }
  out.push(...napkin(h));
  return out;
};
export const hatch = (h: Hut): BufferGeometry[] => [...hatchFrame(h), ...shutter(h), ...awning(h), ...counter(h)];
