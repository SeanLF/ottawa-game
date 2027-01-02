import { CircleGeometry } from "three";
import hauled from "../../interface/carried-loads/loads.json" with { type: "json" };
import spec from "../../place/street/street-life/works.json" with { type: "json" };
import { type Builder, DARK, KIND, p3, prism } from "./shapes.ts";
import { rounded } from "./works-tractor-block.ts";

const steel = "#898e8b",
  amber = "#ffac27",
  red = "#b92a22",
  hole = "#0c0d0f";
const LOAD = 21,
  MOVES = 22,
  GATE = 23;
const STAKES = [-3.7, -1.6, 0.6];
const { logs: PILE, tones: BARK } = hauled.loads["timber-truck"];
const SIDES = [-1, 1];
export interface Place {
  front: number;
  rear: number;
  axles: number[];
  cab: number;
}
type Log = [x: number, y: number, r: number, back: number, front: number];
const tail = (b: Builder, rear: number) => {
  b.box(2.3, 0.14, 0.14, DARK, 0, 0.86, rear + 0.14);
  for (const s of SIDES) b.box(0.24, 0.13, 0.06, red, s * 0.92, 0.86, rear + 0.05, { kind: KIND.brake });
};
const guards = (b: Builder, [first, second]: number[], y = 1.11) => {
  const z = (first + second) / 2,
    long = first - second + 1.15;
  for (const s of SIDES) {
    if (!b.fine) continue;
    b.box(0.36, 0.06, long, DARK, s * 1.04, y, z);
    b.box(0.36, 0.5, 0.04, DARK, s * 1.04, 0.72, z - long / 2);
  }
};
const hopper = (b: Builder, rear: number, green: string) => {
  const hatch = { part: MOVES };
  prism(
    b,
    [
      [rear + 0.12, 1.02],
      [rear + 0.08, 1.92],
      [rear + 0.55, 2.82],
      [rear + 1.3, 3.08],
      [rear + 1.3, 1.02],
    ],
    -1.2,
    1.2,
    green,
    hatch,
  );
  b.box(1.9, 0.66, 0.05, hole, 0, 1.52, rear + 0.085, hatch);
  b.box(2.02, 0.1, 0.12, steel, 0, 1.9, rear + 0.08, hatch);
  b.box(2.02, 0.12, 0.2, steel, 0, 1.12, rear + 0.1, hatch);
  b.box(2.3, 0.07, 0.3, DARK, 0, 0.66, rear + 0.16);
  for (const s of SIDES) {
    b.box(0.09, 0.14, 0.24, amber, s * 1.215, 1.95, rear + 0.6, hatch);
    if (!b.fine) continue;
    b.box(0.07, 0.44, 0.07, DARK, s * 1.08, 0.86, rear + 0.16);
    b.tube([p3(s * 1.16, 1.2, rear + 0.05), p3(s * 1.16, 1.95, rear + 0.04)], 0.028, "#d9c04a", hatch);
    b.tube([p3(s * 1.23, 2.45, rear + 1.2), p3(s * 1.23, 1.2, rear + 0.3)], 0.055, steel, hatch);
  }
};
const collection = (b: Builder, { rear, cab }: Place) => {
  const green = "#2f5a44",
    rib = "#24483a",
    back = rear + 1.3,
    front = cab - 0.12,
    long = front - back,
    z = (front + back) / 2;
  b.box(1.5, 0.2, front - rear - 0.6, DARK, 0, 1.08, (front + rear + 0.6) / 2);
  rounded(b, green, { size: [2.4, 1.94, long], at: [0, 2.15, z], radius: 0.32 });
  b.box(2.42, 0.14, long, rib, 0, 1.24, z);
  for (let k = 0; k < 5; k += 1) {
    const at = back + 0.14 + (k * (long - 0.5)) / 4;
    for (const s of SIDES) if (b.fine) b.box(0.07, 1.42, 0.11, rib, s * 1.215, 2.05, at);
    if (b.fine) b.box(1.8, 0.05, 0.11, rib, 0, 3.12, at);
  }
  for (const s of SIDES) {
    b.box(0.17, 0.11, 0.17, amber, s * 1.01, 3.16, rear + 1.45);
    if (b.fine) b.tube([p3(s * 1.245, 2.82, back + 0.05), p3(s * 1.245, 2.82, front - 0.25)], 0.03, steel);
  }
  hopper(b, rear, green);
  tail(b, rear);
};
const gravel = (b: Builder, rear: number, cab: number) => {
  const stock = { kind: spec.stock.tag, part: LOAD };
  prism(
    b,
    [
      [rear + 0.34, 1.36],
      [rear + 1.15, 2.08],
      [(rear + cab) / 2, 2.56],
      [cab - 0.95, 2.24],
      [cab - 0.3, 1.36],
    ],
    -1.08,
    1.08,
    "#857666",
    stock,
  );
  if (!b.fine) return;
  for (let i = 0; i < 16; i += 1)
    b.box(
      0.18 + (i % 3) * 0.1,
      0.12,
      0.2,
      i % 2 ? "#9a8b7b" : "#6f6456",
      Math.sin(i * 9) * 0.85,
      2.22 + Math.cos(i * 5) * 0.1,
      (rear + cab) / 2 + Math.sin(i * 7) * 1.1,
      { ...stock, rx: i },
    );
};
const tipper = (b: Builder, { rear, cab, axles }: Place) => {
  const body = "#c4923f",
    rib = "#a2762f",
    back = rear + 0.22,
    front = cab - 0.16,
    z = (front + back) / 2,
    tips = { part: MOVES };
  b.box(1.5, 0.22, front - rear - 0.3, DARK, 0, 1.03, (front + rear + 0.3) / 2);
  b.box(2.4, 0.16, front - back, body, 0, 1.28, z, tips);
  for (const s of SIDES) {
    b.box(0.09, 1.02, front - back, body, s * 1.175, 1.82, z, tips);
    b.box(0.17, 0.12, front - back + 0.04, rib, s * 1.175, 2.37, z, tips);
    for (let k = 0; k < 5; k += 1)
      if (b.fine) b.box(0.08, 0.9, 0.1, rib, s * 1.24, 1.82, back + 0.3 + (k * (front - back - 0.6)) / 4, tips);
  }
  b.box(2.36, 1.6, 0.12, body, 0, 2.13, front, tips);
  b.box(2.36, 0.09, 0.72, body, 0, 2.95, front + 0.3, tips);
  b.box(2.36, 0.12, 0.12, rib, 0, 2.93, front, tips);
  b.box(2.32, 1.02, 0.1, body, 0, 1.82, back, { part: GATE });
  b.box(2.34, 0.11, 0.16, rib, 0, 2.3, back, { part: GATE });
  if (b.fine) for (const x of [-0.55, 0.55]) b.box(0.1, 0.9, 0.04, rib, x, 1.79, back - 0.065, { part: GATE });
  gravel(b, rear, cab);
  guards(b, axles);
  tail(b, rear);
};
const log = (b: Builder, k: number, [x, y, r, back, front]: Log) => {
  const o = { part: LOAD, sides: 9 };
  b.tube([p3(x, y, back), p3(x, y, front)], r, BARK[k % 2], o);
  if (!b.fine) {
    b.add(new CircleGeometry(r * 0.85, 5), "#c9a47a", { ...o, m: b.at(x, y, back - 0.012, 0, Math.PI) });
    return;
  }
  for (const way of [-1, 1]) {
    const end = way < 0 ? back : front;
    b.tube([p3(x, y, end - way * 0.02), p3(x, y, end + way * 0.012)], r * 0.87, "#c9a47a", o);
    b.tube([p3(x, y, end - way * 0.016), p3(x, y, end + way * 0.017)], r * 0.45, "#b99165", o);
  }
};
const crane = (b: Builder, cab: number) => {
  const paint = "#c46a34",
    z = cab - 0.62;
  b.box(1.9, 0.16, 0.6, DARK, 0, 1.3, z);
  b.box(0.46, 1.55, 0.46, paint, 0.5, 2.14, z);
  b.box(0.26, 0.28, 1.85, paint, 0.5, 3.02, z - 0.68, { rx: -0.22 });
  if (!b.fine) return;
  b.box(0.2, 0.2, 1.35, "#9a5530", 0.5, 2.82, z - 1.15, { rx: 0.2 });
  b.box(0.5, 0.12, 0.34, DARK, 0.5, 2.64, z - 1.78);
  for (const s of SIDES) b.box(0.3, 0.3, 0.34, paint, s * 1.02, 1.3, z);
};
const logs = (b: Builder, { rear, cab, axles }: Place) => {
  b.box(1.5, 0.24, cab - rear - 0.3, DARK, 0, 1.08, (cab + rear + 0.3) / 2);
  for (const [k, z] of STAKES.entries()) {
    b.box(2.44, 0.22, 0.26, DARK, 0, 1.31, z);
    for (const s of SIDES) {
      const o = { part: s > 0 ? MOVES + k : 0 };
      b.box(0.11, 1.62, 0.14, steel, s * 1.15, 2.2, z, o);
      if (b.fine) b.box(0.14, 0.06, 0.17, amber, s * 1.15, 3.03, z, o);
    }
  }
  for (const [k, row] of PILE.entries()) log(b, k, row as Log);
  crane(b, cab);
  guards(b, axles);
  tail(b, rear);
};
const winch = (b: Builder, front: number) => {
  b.box(2.34, 0.9, 0.1, DARK, 0, 1.8, front);
  b.box(2.42, 0.09, 0.14, steel, 0, 2.28, front);
  for (const s of SIDES) b.box(0.08, 0.34, 0.34, DARK, s * 0.42, 1.55, front - 0.3);
  b.tube([p3(-0.42, 1.57, front - 0.3), p3(0.42, 1.57, front - 0.3)], 0.14, steel);
  if (b.fine) b.tube([p3(0, 1.45, front - 0.38), p3(0, 1.41, front - 1.7)], 0.022, hole);
};
const rails = (b: Builder, back: number, front: number) => {
  for (const s of SIDES) {
    b.box(0.1, 0.1, front - back, DARK, s * 1.19, 1.62, (front + back) / 2);
    for (let k = 0; k < 5; k += 1)
      if (b.fine || k % 4 === 0)
        b.box(0.08, 0.26, 0.08, DARK, s * 1.19, 1.47, back + 0.05 + (k * (front - back - 0.1)) / 4);
  }
};
const flatbed = (b: Builder, { rear, cab, axles }: Place) => {
  const deck = "#c6a54a",
    back = rear + 0.5,
    front = cab - 0.18;
  b.box(1.5, 0.2, front - rear - 0.4, DARK, 0, 1.05, (front + rear + 0.4) / 2);
  b.box(2.44, 0.18, front - back, deck, 0, 1.25, (front + back) / 2);
  b.box(2.14, 0.03, front - back - 0.2, steel, 0, 1.35, (front + back) / 2);
  b.box(2.4, 0.12, 0.58, deck, 0, 1.14, rear + 0.23, { rx: -0.34 });
  if (b.fine)
    for (let z = back + 0.4; z < front - 0.6; z += 0.55)
      for (const s of SIDES) b.box(0.3, 0.012, 0.07, DARK, s * 0.62, 1.372, z);
  rails(b, back, front - 0.1);
  winch(b, front);
  b.box(1.3, 0.07, 0.3, DARK, 0, 2.84, cab + 0.55);
  for (const s of SIDES) b.box(0.42, 0.13, 0.26, amber, s * 0.45, 2.93, cab + 0.55);
  b.box(0.42, 0.11, 0.24, "#efeee7", 0, 2.92, cab + 0.55);
  guards(b, axles);
  tail(b, rear);
};
export const hauls = [
  {
    id: "garbage-truck",
    stretch: 1.15,
    tall: 3.22,
    cab: "#e6e7e2",
    body: collection,
    moves: ({ rear }: Place) => ({ [MOVES]: [41, 3.02, rear + 1.3, 1.05] }),
  },
  {
    id: "dump-truck",
    stretch: 0.45,
    tall: 3.0,
    cab: "#c4923f",
    body: tipper,
    moves: ({ rear }: Place) => ({
      [LOAD]: [40, 1.15, rear + 0.2, -0.85],
      [MOVES]: [41, 1.15, rear + 0.2, -0.85],
      [GATE]: [41, 1.31, rear + 0.2, -2.4],
    }),
  },
  {
    id: "timber-truck",
    stretch: 1.7,
    tall: 3.2,
    cab: "#41536a",
    body: logs,
    moves: () => ({
      [LOAD]: [40, 1.3, 0, 0],
      ...Object.fromEntries(STAKES.map((z, k) => [MOVES + k, [41, 1.39, z, Math.PI / 2]])),
    }),
  },
  { id: "tow-truck", stretch: 1.1, tall: 3.0, cab: "#e6e7e2", body: flatbed },
];
