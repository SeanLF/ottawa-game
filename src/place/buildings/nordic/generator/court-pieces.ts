import type { Colour } from "./material-slots.ts";
import { colour, shaded, WHITE } from "./material-slots.ts";
import type { Point, Spot } from "./mesh-writer.ts";
import { inFrame, KIT, Mesh } from "./mesh-writer.ts";
import { write } from "./row/sign-letters.ts";

const wood = "larch";
const OAK: Colour = colour("#c4905a");
export const GATE = { wide: 4.6, high: 3.3 };
export const LEAF = { wide: 0.85, low: 0.12, high: 2.15, thick: 0.07 };
const HERON: Spot[] = [
  [-0.42, 0.9],
  [-0.18, 0.905],
  [-0.14, 0.87],
  [-0.13, 0.81],
  [-0.09, 0.73],
  [-0.05, 0.66],
  [-0.1, 0.56],
  [-0.09, 0.46],
  [0, 0.37],
  [0.14, 0.33],
  [0.28, 0.33],
  [0.42, 0.28],
  [0.36, 0.4],
  [0.26, 0.53],
  [0.14, 0.62],
  [0.06, 0.67],
  [0.02, 0.74],
  [-0.03, 0.82],
  [-0.02, 0.89],
  [0.12, 0.92],
  [-0.05, 0.98],
  [-0.13, 0.97],
  [-0.18, 0.935],
];
const SQUIRREL: Spot[] = [
  [-0.36, 0.66],
  [-0.3, 0.6],
  [-0.2, 0.57],
  [-0.2, 0.5],
  [-0.33, 0.47],
  [-0.33, 0.4],
  [-0.17, 0.37],
  [-0.15, 0.23],
  [-0.15, 0.1],
  [-0.31, 0.06],
  [-0.27, 0],
  [0.06, 0.01],
  [0.13, 0.12],
  [0.12, 0.34],
  [0.06, 0.54],
  [-0.04, 0.69],
  [-0.1, 0.79],
  [-0.16, 0.92],
  [-0.2, 0.8],
  [-0.29, 0.76],
];
const TAIL: Spot[] = [
  [0.1, 0.05],
  [0.3, 0.07],
  [0.43, 0.24],
  [0.41, 0.47],
  [0.31, 0.65],
  [0.33, 0.8],
  [0.46, 0.85],
  [0.37, 0.98],
  [0.2, 0.96],
  [0.13, 0.8],
  [0.17, 0.58],
  [0.21, 0.4],
  [0.16, 0.2],
];
const HALF_MAPLE: Spot[] = [
  [0.02, 0],
  [0.03, 0.24],
  [0.3, 0.19],
  [0.27, 0.28],
  [0.5, 0.46],
  [0.44, 0.51],
  [0.49, 0.68],
  [0.35, 0.65],
  [0.31, 0.72],
  [0.17, 0.58],
  [0.21, 0.86],
  [0.1, 0.81],
  [0, 1],
];
const MAPLE: Spot[] = [
  ...HALF_MAPLE,
  ...HALF_MAPLE.slice(0, -1)
    .toReversed()
    .map(([u, y]): Spot => [-u, y]),
];
const MALLET: Spot[] = [
  [-0.05, 0],
  [0.05, 0],
  [0.045, 0.62],
  [0.27, 0.64],
  [0.3, 0.98],
  [-0.3, 0.98],
  [-0.27, 0.64],
  [-0.045, 0.62],
];
const CHISEL: Spot[] = [
  [-0.07, 0.98],
  [-0.08, 0.62],
  [-0.03, 0.58],
  [-0.03, 0.4],
  [-0.06, 0.36],
  [-0.06, 0.06],
  [0.06, 0],
  [0.06, 0.36],
  [0.03, 0.4],
  [0.03, 0.58],
  [0.08, 0.62],
  [0.07, 0.98],
];
const TEETH = 11;
const SAW: Spot[] = [
  [-0.4, 0.14],
  [-0.56, 0.04],
  [-0.8, 0.16],
  [-0.9, 0.5],
  [-0.78, 0.84],
  [-0.54, 0.92],
  [-0.4, 0.8],
  [0.95, 0.66],
  [0.95, 0.46],
  ...Array.from({ length: TEETH }, (_, k): Spot[] => {
    const at = (share: number) => 0.95 - (1.35 * share) / TEETH;
    const low = (share: number) => 0.46 - (0.24 * share) / TEETH;
    return [
      [at(k + 0.15), low(k) - 0.1],
      [at(k + 1), low(k + 1)],
    ];
  }).flat(),
];
type Turned = { at: Spot; size: number; tilt?: number; flip?: boolean };
function rounded(ring: Spot[]): Spot[] {
  return ring.flatMap(([u, y], k): Spot[] => {
    const [pu, py] = ring[(k + 1) % ring.length];
    return [
      [u * 0.8 + pu * 0.2, y * 0.8 + py * 0.2],
      [u * 0.2 + pu * 0.8, y * 0.2 + py * 0.8],
    ];
  });
}
function carved(mesh: Mesh, ring: Spot[], { at, size, tilt = 0, flip = false }: Turned, out: number, way = 1) {
  const [sin, cos] = [Math.sin(tilt), Math.cos(tilt)];
  const middle: Spot = [0, 0.5];
  const spread = ring.map(([u, y]): Spot => {
    const [p, q] = [(flip ? -u : u) * size, (y - middle[1]) * size];
    return [at[0] + p * cos - q * sin, at[1] + p * sin + q * cos];
  });
  const area = spread.reduce((sum, [u, y], k) => {
    const [pu, py] = spread[(k + 1) % spread.length];
    return sum + u * py - pu * y;
  }, 0);
  const line = area > 0 === way > 0 ? spread : spread.toReversed();
  const high = out + way * 0.03;
  const centre: Spot = [
    line.reduce((sum, [u]) => sum + u, 0) / line.length,
    line.reduce((sum, [, y]) => sum + y, 0) / line.length,
  ];
  const top = line.map(([u, y]): Spot => [u + (centre[0] - u) * 0.05, y + (centre[1] - y) * 0.05]);
  for (const [k, [u, y]] of line.entries()) {
    const n = (k + 1) % line.length;
    const spots: Point[] = [
      [u, y, out],
      [line[n][0], line[n][1], out],
      [top[n][0], top[n][1], high],
      [top[k][0], top[k][1], high],
    ];
    mesh.face(
      wood,
      shaded(OAK, 0.72),
      spots.map((spot) => inFrame(KIT, ...spot)),
    );
  }
  mesh.plate(wood, OAK, top, [], ([u, y]) => inFrame(KIT, u, y, high));
}
export function gate() {
  const mesh = new Mesh();
  const [half, high] = [GATE.wide / 2, GATE.high];
  for (const way of [-1, 1]) {
    const span = (from: number, to: number): Spot => (way > 0 ? [half - to, half - from] : [from - half, to - half]);
    mesh.block("cut_stone", colour("#cdbb98"), KIT, span(0, 0.42), [-0.5, 0.55], [-0.2, 0.2], 0.02);
    mesh.block(wood, OAK, KIT, span(0.06, 0.34), [0.55, high], [-0.13, 0.13], 0.02);
    const foot = inFrame(KIT, way * (half - 0.3), 2.25, 0);
    const head = inFrame(KIT, way * (half - 1.05), high, 0);
    mesh.bar(wood, OAK, [foot, head], KIT.out, [0.14, 0.09]);
  }
  return mesh;
}
export function gateLeaf(kind: "heron" | "squirrel") {
  const mesh = new Mesh();
  const { wide, low, high, thick } = LEAF;
  const boards = 6;
  for (let k = 0; k < boards; k++)
    mesh.box(
      wood,
      shaded(OAK, 0.72 + 0.04 * ((k * 5) % 4)),
      KIT,
      [(k * wide) / boards + 0.002, ((k + 1) * wide) / boards - 0.002],
      [low, high],
      [0, thick * 0.6],
    );
  for (const [u, y] of [
    [
      [0, wide],
      [low, low + 0.16],
    ],
    [
      [0, wide],
      [high - 0.16, high],
    ],
    [
      [0, 0.12],
      [low + 0.16, high - 0.16],
    ],
    [
      [wide - 0.12, wide],
      [low + 0.16, high - 0.16],
    ],
    [
      [0.12, wide - 0.12],
      [0.62, 0.74],
    ],
  ] as [Spot, Spot][])
    mesh.block(wood, OAK, KIT, u, y, [thick * 0.5, thick + 0.02], 0.008);
  const face = thick * 0.6;
  const middle = wide / 2;
  if (kind === "heron") {
    carved(mesh, rounded(HERON), { at: [middle, 1.37], size: 0.76 }, face);
    for (const [a, b, c] of [
      [0.03, 0.06, 0.02],
      [0.11, 0.17, 0.1],
    ]) {
      const spot = (u: number, y: number) => inFrame(KIT, middle + u * 0.76, 0.99 + y * 0.76, face + 0.012);
      mesh.bar(wood, OAK, [spot(a, 0.36), spot(b, 0.18)], KIT.out, [0.022, 0.024]);
      mesh.bar(wood, OAK, [spot(b, 0.18), spot(c, 0)], KIT.out, [0.022, 0.024]);
    }
  } else {
    carved(mesh, rounded(TAIL), { at: [middle, 1.36], size: 0.74 }, face);
    carved(mesh, rounded(SQUIRREL), { at: [middle, 1.36], size: 0.74 }, face + 0.004);
  }
  for (const [u, tilt] of [
    [0.28, 0.4],
    [0.58, -0.5],
  ])
    carved(mesh, MAPLE, { at: [u, 0.45], size: 0.24, tilt }, face);
  for (const y of [0.68, high - 0.08])
    mesh.box("iron", WHITE, KIT, [0, 0.42], [y - 0.025, y + 0.025], [thick + 0.02, thick + 0.028], "flrtd");
  return mesh;
}
export function gateHead() {
  const mesh = new Mesh();
  const [half, high] = [GATE.wide / 2, GATE.high];
  mesh.block(wood, OAK, KIT, [-half, half], [high, high + 0.62], [-0.1, 0.1], 0.015);
  for (const y of [high - 0.04, high + 0.6])
    mesh.block(wood, shaded(OAK, 0.9), KIT, [-half, half], [y, y + 0.08], [-0.16, 0.16], 0.012);
  for (let k = 0; k < 9; k++) {
    const u = -half + 0.25 + (k * (2 * half - 0.5)) / 8;
    mesh.block(wood, OAK, KIT, [u - 0.045, u + 0.045], [high + 0.68, high + 0.8], [-0.5, 0.5], 0.006);
  }
  for (const [y, out] of [
    [high + 0.8, 0.55],
    [high + 0.87, 0.36],
    [high + 0.94, 0.17],
  ])
    mesh.box(wood, shaded(OAK, 0.8), KIT, [-half, half], [y, y + 0.07], [-out, out]);
  for (const way of [1, -1]) {
    const face = way * 0.1;
    carved(mesh, MALLET, { at: [-0.1, high + 0.31], size: 0.46, tilt: 0.7 }, face, way);
    carved(mesh, CHISEL, { at: [0.1, high + 0.31], size: 0.46, tilt: -0.7 }, face + way * 0.004, way);
    carved(mesh, SAW, { at: [-1.02, high + 0.31], size: 0.5, tilt: 0.06 }, face, way);
    for (const [u, tilt] of [
      [1.05, 0.3],
      [1.75, -0.4],
      [-1.85, 0.2],
    ])
      carved(mesh, MAPLE, { at: [u, high + 0.31], size: 0.42, tilt }, face, way);
  }
  return mesh;
}
export function treeRing() {
  const mesh = new Mesh();
  const [inner, outer, count] = [0.4, 0.62, 20];
  const spot = (reach: number, k: number, y: number) => {
    const a = (k * 2 * Math.PI) / count;
    return inFrame(KIT, Math.cos(a) * reach, y, Math.sin(a) * reach);
  };
  for (let k = 0; k < count; k++) {
    const [from, to] = [k + 0.06, k + 0.94];
    const tint = shaded(colour("#9a5a42"), 0.85 + 0.07 * ((k * 7) % 4));
    const top = [spot(inner, from, 0.02), spot(inner, to, 0.02), spot(outer, to, 0.02), spot(outer, from, 0.02)];
    mesh.face("cut_stone", tint, top);
    mesh.face("mud", WHITE, [spot(0, 0, 0.012), spot(inner, k, 0.012), spot(inner, k + 1, 0.012)].toReversed());
  }
  return mesh;
}
export function yardSign() {
  const mesh = new Mesh();
  const paint = { slot: "sign_paint" as const, tint: colour("#e4d6b4"), room: 3.2 };
  write(mesh, KIT, { ...paint, text: "SIT, DRINK, STAY", letters: "slab", at: [0, 0.42, 0.004], high: 0.34 });
  write(mesh, KIT, { ...paint, text: "L'eau est à tous", letters: "script", at: [0, 0, 0.004], high: 0.26 });
  return mesh;
}
